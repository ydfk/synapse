package assistant

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/internal/service"
	"strings"
)

func history(l service.Library, in *HistoryInput) (*HistoryOutput, error) {
	items, total, e := l.Turns(in.ID, in.Page, in.PageSize, nil)
	return &HistoryOutput{"private, no-store", common.Page[service.Turn]{Items: items, Total: total, Page: in.Page, PageSize: in.PageSize}}, e
}
func (h handlers) chat(l service.Library, in *ChatInput) (*huma.StreamResponse, error) {
	id, ask := in.ID, in.Body
	ask.Question = strings.TrimSpace(ask.Question)
	doc, e := l.Source(id, ask.DocumentVersion)
	if e != nil {
		return nil, e
	}
	if e = l.CheckTurn(ask.TurnID); e != nil {
		return nil, e
	}
	var pairs [][2]string
	if ask.Context.Mode == "document" {
		turns, _, e := l.Turns(id, 1, 6, nil)
		if e != nil {
			return nil, e
		}
		for _, t := range turns {
			pairs = append(pairs, [2]string{t.Question.Content, t.Answer.Content})
		}
	}
	messages, e := service.ChatPrompt(doc, ask, pairs)
	if e != nil {
		return nil, e
	}
	// writer 生命周期超出请求处理函数，不能保留 Fiber 上下文。
	ctx := context.Background()
	l.DB = l.DB.WithContext(ctx)
	g, e := h.client.Start(ctx, l, messages, true)
	if e != nil {
		return nil, e
	}
	return &huma.StreamResponse{Body: func(ctx huma.Context) {
		c := humafiber.Unwrap(ctx)
		c.Set("Content-Type", "text/event-stream; charset=utf-8")
		c.Set("Cache-Control", "no-cache, no-transform")
		c.Set("X-Accel-Buffering", "no")
		if err := c.SendStreamWriter(func(w *bufio.Writer) {
			defer g.Close()
			send := func(event string, payload any) error {
				raw, e := json.Marshal(payload)
				if e != nil {
					return e
				}
				if _, e = fmt.Fprintf(w, "event: %s\ndata: %s\n\n", event, raw); e != nil {
					return e
				}
				return w.Flush()
			}
			if send("meta", map[string]any{"turnId": ask.TurnID, "documentVersion": ask.DocumentVersion, "contextMode": ask.Context.Mode, "modelName": g.Model}) != nil {
				return
			}
			seq := 0
			answer, e := g.Stream(func(text string) error {
				if text == "" {
					if _, e := w.WriteString(": ping\n\n"); e != nil {
						return e
					}
					return w.Flush()
				}
				seq++
				return send("delta", map[string]any{"seq": seq, "text": text})
			})
			var t service.Turn
			if e == nil {
				t, e = l.SaveTurn(id, ask, g.Model, answer)
			}
			if e != nil {
				var f *service.Failure
				if !errors.As(e, &f) {
					f = service.Fail(500, "internal_error", "对话未保存")
				}
				_ = send("error", map[string]any{"status": f.Status, "code": f.Code, "detail": f.Detail, "retryable": f.Status >= 500})
				return
			}
			_ = send("done", map[string]any{"turnId": t.TurnID, "questionId": t.Question.ID, "answerId": t.Answer.ID})
		}); err != nil {
			g.Close()
		}
	}}, nil
}
