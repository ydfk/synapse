package main

import (
	"bufio"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/user"
	"go-fiber-starter/internal/service"
	"go-fiber-starter/pkg/config"
	"go-fiber-starter/pkg/db"
	"go-fiber-starter/pkg/logger"
	"go.uber.org/zap"
	"go.uber.org/zap/zaptest/observer"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"
)

type slowProvider struct{ cancelled chan bool }

func (s slowProvider) RoundTrip(req *http.Request) (*http.Response, error) {
	var body struct {
		Stream   bool
		Messages []service.Prompt
	}
	if e := json.NewDecoder(req.Body).Decode(&body); e != nil {
		return nil, e
	}
	req.Body.Close()
	r, w := io.Pipe()
	go func() {
		defer w.Close()
		if !body.Stream {
			content := "## 结论\n学习笔记\n## 原理\n示例"
			switch instruction := body.Messages[0].Content; {
			case strings.Contains(instruction, "只输出 JSON"):
				content = `{"items":[{"title":"响应式依赖","reason":"理解更新"},{"title":"编译原理","reason":"了解模板"},{"title":"调度器","reason":"理解批处理"}]}`
			case strings.Contains(instruction, "先修"):
				content = "## 概念\n这是一篇学习草稿。"
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"message": map[string]string{"content": content}}}})
			return
		}
		write := func(text string) { io.WriteString(w, `data: {"choices":[{"delta":{"content":"`+text+`"}}]}`+"\n\n") }
		write("第一段")
		if strings.HasSuffix(body.Messages[len(body.Messages)-1].Content, "取消测试") {
			for i := 0; i < 100; i++ {
				select {
				case <-req.Context().Done():
					s.cancelled <- true
					return
				case <-time.After(50 * time.Millisecond):
					write("继续")
				}
			}
			return
		}
		select {
		case <-req.Context().Done():
			return
		case <-time.After(time.Second):
		}
		write("第二段")
		io.WriteString(w, "data: [DONE]\n\n")
	}()
	return &http.Response{StatusCode: 200, Body: r}, nil
}
func TestRealStream(t *testing.T) {
	t.Chdir(t.TempDir())
	old, prev, log := db.DB, config.Current, logger.Logger
	defer func() { db.DB = old; config.Current = prev; logger.Logger = log }()
	core, logs := observer.New(zap.DebugLevel)
	logger.Logger = zap.New(core).Sugar()
	config.Current.Database.Path = "test.sqlite"
	config.Current.Jwt.Expiration = 3600
	config.Current.Jwt.Secret = rand.Text()
	base := "https://example.org/v1"
	config.Current.AI.AllowedBaseURLs = []string{base}
	key := make([]byte, 32)
	rand.Read(key)
	config.Current.AI.MasterKey = base64.StdEncoding.EncodeToString(key)
	origin := "http://127.0.0.1:20001"
	config.Current.App.AllowedOrigins = []string{origin}
	if e := db.Init(); e != nil {
		t.Fatal(e)
	}
	pool, _ := db.DB.DB()
	defer pool.Close()
	provider := slowProvider{make(chan bool, 1)}
	app := newAppWithClient(service.AIClient{Transport: provider})
	port := os.Getenv("SYNAPSE_TEST_PORT")
	if port == "" {
		port = "0"
	}
	listener, e := net.Listen("tcp4", net.JoinHostPort("127.0.0.1", port))
	if e != nil {
		t.Fatal(e)
	}
	go func() { _ = app.Listener(listener) }()
	defer app.Shutdown()
	u := user.User{Username: "tester"}
	db.DB.Create(&u)
	token, _ := service.GenerateJWT(&u)
	l := service.Library{DB: db.DB, Owner: u.Id}
	sentinel := "sentinel-provider-secret"
	if _, e = l.SaveSettings(service.SettingsWrite{KeyAction: "replace", APIKey: &sentinel, BaseURL: base, ModelName: "demo"}); e != nil {
		t.Fatal(e)
	}
	d, e := l.CreateDocument(service.DocWrite{Title: "Vue", TagNames: []string{}}, nil)
	if e != nil {
		t.Fatal(e)
	}
	urls := []string{"http://" + listener.Addr().String()}
	if port != "0" {
		urls = append(urls, origin)
	}
	client := http.Client{Timeout: 6 * time.Second}
	for _, host := range urls {
		path := host + "/api/documents/" + d.Document.Id.String() + "/chat/stream"
		pre, _ := http.NewRequest("OPTIONS", path, nil)
		pre.Header.Set("Origin", origin)
		pre.Header.Set("Access-Control-Request-Method", "POST")
		pre.Header.Set("Access-Control-Request-Headers", "Authorization, Content-Type")
		opt, e := client.Do(pre)
		if e != nil {
			t.Fatal(e)
		}
		opt.Body.Close()
		if opt.Header.Get("Access-Control-Allow-Origin") != origin {
			t.Fatal("预检失败", opt.StatusCode)
		}
		for _, q := range []string{"取消测试", "解释"} {
			payload := `{"turnId":"` + uuid.NewString() + `","documentVersion":1,"question":"` + q + `","context":{"mode":"document"}}`
			req, _ := http.NewRequest("POST", path, strings.NewReader(payload))
			req.Header.Set("Authorization", "Bearer "+token)
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("Accept", "text/event-stream, application/problem+json")
			start := time.Now()
			res, e := client.Do(req)
			if e != nil {
				t.Fatal(e)
			}
			if res.StatusCode != 200 || res.Header.Get("X-Accel-Buffering") != "no" || res.ContentLength >= 0 || !strings.HasPrefix(res.Header.Get("Content-Type"), "text/event-stream") {
				t.Fatal("流响应错误", res.StatusCode)
			}
			scan := bufio.NewScanner(res.Body)
			var first, second, done time.Duration
			for scan.Scan() {
				line := scan.Text()
				if strings.Contains(line, sentinel) {
					t.Fatal("响应泄露")
				}
				if strings.Contains(line, "第一段") {
					first = time.Since(start)
					if q == "取消测试" {
						break
					}
				}
				if strings.Contains(line, "第二段") {
					second = time.Since(start)
				}
				if line == "event: done" {
					done = time.Since(start)
				}
			}
			res.Body.Close()
			if q == "取消测试" {
				select {
				case <-provider.cancelled:
				case <-time.After(3 * time.Second):
					t.Fatal("断连未取消")
				}
				continue
			}
			t.Log(host, first, second, done)
			if first <= 0 || first >= time.Second || second < time.Second || done < second {
				t.Fatal("分帧错误")
			}
		}
	}
	if stop := os.Getenv("SYNAPSE_TEST_STOP"); stop != "" && port != "0" {
		for end := time.Now().Add(25 * time.Minute); time.Now().Before(end); time.Sleep(time.Second) {
			if _, e := os.Stat(stop); e == nil {
				break
			}
		}
	}
	for _, entry := range logs.All() {
		if strings.Contains(entry.Message, sentinel) {
			t.Fatal("日志泄露")
		}
	}
}
