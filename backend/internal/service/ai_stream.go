package service

import (
	"bufio"
	"context"
	"encoding/json"
	"io"
	"strings"
	"time"
	"unicode/utf8"
)

type fragment struct {
	text string
	err  error
	done bool
}

func decodeStream(ctx context.Context, r io.Reader, out chan<- fragment) {
	send := func(f fragment) bool {
		select {
		case out <- f:
			return true
		case <-ctx.Done():
			return false
		}
	}
	limited := &io.LimitedReader{R: r, N: providerBudget + 1}
	scan := bufio.NewScanner(limited)
	scan.Buffer(nil, providerBudget)
	var lines []string
	for scan.Scan() {
		if limited.N == 0 {
			break
		}
		line := scan.Text()
		if strings.HasPrefix(line, "data:") {
			lines = append(lines, strings.TrimPrefix(line[5:], " "))
		}
		if line != "" || len(lines) == 0 {
			continue
		}
		data := strings.Join(lines, "\n")
		lines = nil
		if data == "[DONE]" {
			send(fragment{done: true})
			return
		}
		var frame struct {
			Choices []struct {
				Delta *struct {
					Content string
					Refusal string
				}
				Finish string `json:"finish_reason"`
			}
			Usage json.RawMessage
			Error json.RawMessage
		}
		if !utf8.ValidString(data) || json.Unmarshal([]byte(data), &frame) != nil || frame.Error != nil {
			break
		}
		if len(frame.Choices) == 0 {
			if frame.Usage != nil {
				continue
			}
			break
		}
		c := frame.Choices[0]
		if c.Delta == nil || c.Delta.Refusal != "" || c.Finish != "" && c.Finish != "stop" {
			break
		}
		if !send(fragment{text: c.Delta.Content}) {
			return
		}
	}
	send(fragment{err: providerError(scan.Err())})
}

// 空字符串仅用于通知下游发送心跳。
func (g *Generation) Stream(emit func(string) error) (string, error) {
	return g.stream(emit, 45*time.Second, 15*time.Second)
}
func (g *Generation) stream(emit func(string) error, idle, ping time.Duration) (string, error) {
	ctx, cancel := context.WithCancel(g.Ctx)
	defer cancel()
	out := make(chan fragment)
	go decodeStream(ctx, g.Body, out)
	timer := time.NewTimer(idle)
	defer timer.Stop()
	ticker := time.NewTicker(ping)
	defer ticker.Stop()
	var answer strings.Builder
	for {
		select {
		case <-ctx.Done():
			return "", providerError(ctx.Err())
		case <-timer.C:
			return "", providerError(context.DeadlineExceeded)
		case <-ticker.C:
			if e := emit(""); e != nil {
				return "", e
			}
		case f := <-out:
			if f.err != nil {
				return "", f.err
			}
			if f.done {
				if strings.TrimSpace(answer.String()) == "" {
					return "", providerError(nil)
				}
				return answer.String(), nil
			}
			timer.Reset(idle)
			if f.text == "" {
				continue
			}
			if answer.Len()+len(f.text) > 128<<10 {
				return "", providerError(nil)
			}
			if e := emit(f.text); e != nil {
				return "", e
			}
			answer.WriteString(f.text)
		}
	}
}
