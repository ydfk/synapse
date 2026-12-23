package main

import (
	"encoding/json"
	"go-fiber-starter/pkg/config"
	"go-fiber-starter/pkg/logger"
	"go.uber.org/zap"
	"go.uber.org/zap/zaptest/observer"
	"io"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestApp(t *testing.T) {
	old := config.Current
	oldLog := logger.Logger
	defer func() { config.Current = old; logger.Logger = oldLog }()
	core, logs := observer.New(zap.DebugLevel)
	logger.Logger = zap.New(core).Sugar()
	allowed := "http://localhost:20000"
	config.Current.App.AllowedOrigins = []string{allowed}
	app := newApp()
	for _, origin := range []string{allowed, "https://other.example"} {
		r := httptest.NewRequest("OPTIONS", "/api/auth/profile", nil)
		r.Header.Set("Origin", origin)
		r.Header.Set("Access-Control-Request-Method", "GET")
		r.Header.Set("Access-Control-Request-Headers", "Authorization")
		resp, e := app.Test(r)
		if e != nil {
			t.Fatal(e)
		}
		resp.Body.Close()
		if (resp.Header.Get("Access-Control-Allow-Origin") == origin) != (origin == allowed) {
			t.Fatal(origin)
		}
	}
	for _, path := range []string{"/docs", "/openapi.json", "/api/health"} {
		resp, e := app.Test(httptest.NewRequest("GET", path, nil))
		if e != nil || resp.StatusCode != 200 {
			t.Fatal(path, e)
		}
		b, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if path == "/openapi.json" {
			for _, op := range []string{"get-health", "login-user", "register-user", "get-user-profile"} {
				if !strings.Contains(string(b), op) {
					t.Fatal(op)
				}
			}
		}
	}
	r := httptest.NewRequest("POST", "/api/auth/login", strings.NewReader(`{"username":"x","password":"ZZZZZ","apiKey":"ZZZZZ","content":"ZZZZZ"}`))
	r.Header.Set("Content-Type", "application/json")
	resp, e := app.Test(r)
	if e != nil {
		t.Fatal(e)
	}
	b, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 422 || strings.Contains(string(b), "ZZZZZ") {
		t.Fatal(resp.StatusCode)
	}
	for _, entry := range logs.All() {
		if strings.Contains(entry.Message, "ZZZZZ") {
			t.Fatal("敏感日志")
		}
	}
}

func TestBusinessContract(t *testing.T) {
	old := logger.Logger
	logger.Logger = zap.NewNop().Sugar()
	defer func() { logger.Logger = old }()
	app := newApp()
	routes := []struct{ name, method, path, status string }{
		{"get-health", "GET", "/api/health", "200"},
		{"register-user", "POST", "/api/auth/register", "201"},
		{"login-user", "POST", "/api/auth/login", "200"},
		{"get-user-profile", "GET", "/api/auth/profile", "200"},
		{"get-tree", "GET", "/api/tree", "200"},
		{"create-folder", "POST", "/api/folders", "201"},
		{"replace-folder", "PUT", "/api/folders/{id}", "200"},
		{"delete-folder", "DELETE", "/api/folders/{id}", "204"},
		{"list-tags", "GET", "/api/tags", "200"},
		{"list-documents", "GET", "/api/documents", "200"},
		{"create-document", "POST", "/api/documents", "201"},
		{"get-document", "GET", "/api/documents/{id}", "200"},
		{"replace-document", "PUT", "/api/documents/{id}", "200"},
		{"delete-document", "DELETE", "/api/documents/{id}", "204"},
		{"export-document", "GET", "/api/documents/{id}/export", "200"},
		{"get-relations", "GET", "/api/documents/{id}/relations", "200"},
		{"upload-image", "POST", "/api/documents/{id}/images", "201"},
		{"read-image", "GET", "/api/images/{id}", "200"},
		{"get-ai-settings", "GET", "/api/settings/ai", "200"},
		{"save-ai-settings", "PUT", "/api/settings/ai", "200"},
		{"list-chat-turns", "GET", "/api/documents/{id}/chat", "200"},
		{"stream-chat", "POST", "/api/documents/{id}/chat/stream", "200"},
		{"distill-chat", "POST", "/api/documents/{id}/ai/distill", "200"},
		{"recommend-topics", "POST", "/api/documents/{id}/ai/recommendations", "200"},
		{"generate-draft", "POST", "/api/documents/{id}/ai/draft", "200"},
		{"list-due", "GET", "/api/reviews/due", "200"},
		{"set-mastery", "PUT", "/api/documents/{id}/mastery", "200"},
		{"complete-review", "POST", "/api/documents/{id}/reviews", "201"},
		{"list-reviews", "GET", "/api/documents/{id}/reviews", "200"},
	}
	var spec struct {
		Paths map[string]map[string]struct {
			OperationID string
			Security    []map[string][]string
			Responses   map[string]struct {
				Content map[string]struct {
					Schema struct {
						Ref string `json:"$ref"`
					}
				}
			}
			RequestBody struct{ Content map[string]any }
		}
	}
	res, e := app.Test(httptest.NewRequest("GET", "/openapi.json", nil))
	if e != nil {
		t.Fatal(e)
	}
	defer res.Body.Close()
	if e = json.NewDecoder(res.Body).Decode(&spec); e != nil {
		t.Fatal(e)
	}
	count := 0
	for _, methods := range spec.Paths {
		count += len(methods)
	}
	if count != 29 || len(routes) != 29 {
		t.Fatal(count)
	}
	for _, route := range routes {
		t.Run(route.name, func(t *testing.T) {
			op := spec.Paths[route.path][strings.ToLower(route.method)]
			if op.OperationID != route.name {
				t.Fatal("路由不符", op.OperationID)
			}
			success, ok := op.Responses[route.status]
			if !ok {
				t.Fatal("成功码不符")
			}
			media := []string{"application/json"}
			switch route.name {
			case "export-document":
				media = []string{"text/markdown", "application/zip"}
			case "stream-chat":
				media = []string{"text/event-stream"}
			case "read-image":
				media = []string{"image/png", "image/jpeg"}
			}
			if route.status == "204" {
				media = nil
			}
			if len(success.Content) != len(media) {
				t.Fatal(success.Content)
			}
			for _, m := range media {
				if _, ok := success.Content[m]; !ok {
					t.Fatal(m)
				}
			}
			if route.method == "PUT" || route.method == "POST" {
				kind := "application/json"
				if route.name == "upload-image" {
					kind = "multipart/form-data"
				}
				if _, ok := op.RequestBody.Content[kind]; !ok {
					t.Fatal(kind)
				}
			}
			protected := route.name != "login-user" && route.name != "get-health" && route.name != "register-user"
			if protected != (len(op.Security) > 0) {
				t.Fatal("认证声明")
			}
			for status, response := range op.Responses {
				if status[0] == '4' || status[0] == '5' {
					if response.Content["application/problem+json"].Schema.Ref != "#/components/schemas/Problem" {
						t.Fatal(status, response)
					}
				}
			}
			if !protected {
				return
			}
			if _, ok := op.Security[0]["bearerAuth"]; !ok {
				t.Fatal("Bearer")
			}
			if _, ok := op.Responses["401"]; !ok {
				t.Fatal("缺少 401")
			}
			req := httptest.NewRequest(route.method, strings.ReplaceAll(route.path, "{id}", "00000000-0000-4000-8000-000000000001"), nil)
			r, e := app.Test(req)
			if e != nil {
				t.Fatal(e)
			}
			defer r.Body.Close()
			var problem struct {
				Status              int
				Detail, Title, Code string
			}
			if r.StatusCode != 401 || !strings.HasPrefix(r.Header.Get("Content-Type"), "application/problem+json") || json.NewDecoder(r.Body).Decode(&problem) != nil || problem.Status != 401 || problem.Detail == "" || problem.Title == "" || problem.Code != "unauthorized" {
				t.Fatal(r.StatusCode, r.Header.Get("Content-Type"), problem)
			}
		})
	}
}
