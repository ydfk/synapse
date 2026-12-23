package service

import (
	"context"
	"io"
	"strings"
	"testing"
	"testing/iotest"
	"time"
)

func TestStreamFragments(t *testing.T) {
	chunk := func(s string) string { return "data: {\"choices\":[{\"delta\":{\"content\":\"" + s + "\"}}]}\r\n\r\n" }
	done := "data: [DONE]\n\n"
	valid := "data: {\"choices\":[{\"delta\":{\"role\":\"assistant\"}}]}\n\n" + chunk("中文") + chunk("测试") + "data: {\"choices\":[],\"usage\":{}}\n\n" + done
	for _, r := range []io.Reader{strings.NewReader(valid), iotest.OneByteReader(strings.NewReader(valid))} {
		g := Generation{Ctx: context.Background(), Body: io.NopCloser(r)}
		s, e := g.Stream(func(string) error { return nil })
		if s != "中文测试" || e != nil {
			t.Fatal(e)
		}
	}
	for _, s := range []string{done, chunk("hi"), "data: {\n\n" + valid, chunk(strings.Repeat("x", 129<<10)) + done, strings.Repeat(":", providerBudget+1) + valid, strings.Replace(valid, "{\"delta\"", "{\"finish_reason\":\"length\",\"delta\"", 1)} {
		g := Generation{Ctx: context.Background(), Body: io.NopCloser(strings.NewReader(s))}
		if _, e := g.Stream(func(string) error { return nil }); e == nil {
			t.Fatal("接受异常流")
		}
	}
	r, w := io.Pipe()
	defer w.Close()
	defer r.Close()
	g := Generation{Ctx: context.Background(), Body: r}
	if _, e := g.stream(func(string) error { return nil }, time.Millisecond*10, time.Millisecond); e == nil {
		t.Fatal("未超时")
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	g.Ctx = ctx
	if _, e := g.Stream(func(string) error { return nil }); e == nil {
		t.Fatal("未取消")
	}
}
