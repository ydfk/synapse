package service

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"go-fiber-starter/pkg/config"
	"io"
	"net"
	"net/http"
	"sync"
	"time"
)

type Prompt struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}
type AIClient struct {
	Transport http.RoundTripper
	Now       func() time.Time
}
type Generation struct {
	Ctx     context.Context
	Body    io.ReadCloser
	Model   string
	release func()
}

func (g *Generation) Close() { g.release() }

var busy sync.Map

func providerError(e error) *Failure {
	var deadline net.Error
	if errors.Is(e, context.DeadlineExceeded) || errors.As(e, &deadline) && deadline.Timeout() {
		return Fail(504, "provider_timeout", "模型响应超时")
	}
	var failure *Failure
	if errors.As(e, &failure) {
		return failure
	}
	return Fail(502, "provider_error", "模型响应异常")
}
func (c AIClient) Start(ctx context.Context, l Library, messages []Prompt, stream bool) (*Generation, error) {
	s, e := l.setting()
	if e != nil {
		return nil, e
	}
	if s.KeyCipher == "" {
		return nil, Fail(409, "ai_not_configured", "请先配置模型")
	}
	base, e := allowedBase(s.BaseURL, config.Current.AI.AllowedBaseURLs)
	if e != nil {
		return nil, e
	}
	key, e := decryptKey(config.Current.AI.MasterKey, l.Owner, base, s.KeyCipher)
	if e != nil {
		return nil, e
	}
	if _, ok := busy.LoadOrStore(l.Owner, true); ok {
		return nil, Fail(429, "ai_busy", "请等待当前回答结束")
	}
	now := time.Now
	if c.Now != nil {
		now = c.Now
	}
	started := now()
	parent, cancel := context.WithTimeout(ctx, 120*time.Second)
	var body io.ReadCloser
	release := sync.OnceFunc(func() {
		cancel()
		if body != nil {
			body.Close()
		}
		busy.Delete(l.Owner)
	})
	success := false
	defer func() {
		if !success {
			release()
		}
	}()
	raw, e := json.Marshal(map[string]any{"model": s.ModelName, "stream": stream, "messages": messages})
	if e != nil {
		return nil, e
	}
	req, e := http.NewRequestWithContext(parent, "POST", base+"/chat/completions", bytes.NewReader(raw))
	if e != nil {
		return nil, providerError(e)
	}
	req.Header.Set("Authorization", "Bearer "+key)
	req.Header.Set("Content-Type", "application/json")
	if stream {
		req.Header.Set("Accept", "text/event-stream")
	}
	timer := time.AfterFunc(15*time.Second, cancel)
	resp, e := providerClient(c.Transport).Do(req)
	if !timer.Stop() || now().Sub(started) >= 15*time.Second {
		if resp != nil {
			resp.Body.Close()
		}
		return nil, providerError(context.DeadlineExceeded)
	}
	if e != nil {
		return nil, providerError(e)
	}
	body = resp.Body
	switch resp.StatusCode {
	case 401, 403:
		return nil, Fail(502, "provider_auth_failed", "请检查模型凭据")
	case 429:
		return nil, Fail(429, "provider_rate_limited", "模型请求过于频繁")
	case 408, 504:
		return nil, providerError(context.DeadlineExceeded)
	case 200:
	default:
		return nil, providerError(nil)
	}
	success = true
	return &Generation{parent, body, s.ModelName, release}, nil
}

const providerBudget = 2 << 20
