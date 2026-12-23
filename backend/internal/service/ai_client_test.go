package service

import (
	"context"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

type transportFunc func(*http.Request) (*http.Response, error)

func (fn transportFunc) RoundTrip(r *http.Request) (*http.Response, error) { return fn(r) }
func TestAIClient(t *testing.T) {
	l, _ := setupAI(t)
	secret := "provider"
	if _, e := l.SaveSettings(SettingsWrite{0, testBase, "model", "replace", &secret}); e != nil {
		t.Fatal(e)
	}
	for _, s := range []int{401, 429, 504, 302, 200, 200} {
		client := AIClient{Transport: transportFunc(func(r *http.Request) (*http.Response, error) {
			if r.Header.Get("Authorization") != "Bearer provider" || r.URL.Path != "/v1/chat/completions" {
				t.Fatal("凭据或路径错误")
			}
			return &http.Response{StatusCode: s, Body: io.NopCloser(strings.NewReader(""))}, nil
		})}
		g, e := client.Start(context.Background(), l, nil, true)
		if s == 200 {
			if e != nil {
				t.Fatal(e)
			}
			if _, e = client.Start(context.Background(), l, nil, true); e == nil {
				t.Fatal("未限流")
			}
			g.Close()
			continue
		}
		if e == nil || e.(*Failure).Status != map[int]int{401: 502, 429: 429, 504: 504, 302: 502}[s] {
			t.Fatal(s, e)
		}
	}
}

func TestLateHeadersReleaseSlot(t *testing.T) {
	l, _ := setupAI(t)
	key := "demo"
	if _, e := l.SaveSettings(SettingsWrite{0, testBase, "m", "replace", &key}); e != nil {
		t.Fatal(e)
	}
	now := time.Now()
	client := AIClient{Now: func() time.Time { return now }, Transport: transportFunc(func(r *http.Request) (*http.Response, error) {
		now = now.Add(16 * time.Second)
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(""))}, nil
	})}
	for range 2 {
		_, e := client.Start(context.Background(), l, nil, true)
		if e == nil || e.(*Failure).Status != 504 {
			t.Fatal(e)
		}
	}
}
