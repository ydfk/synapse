package study

import (
	"encoding/json"
	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/gofiber/fiber/v3"
	"go-fiber-starter/internal/api/auth"
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/internal/api/library"
	k "go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/internal/model/user"
	"go-fiber-starter/internal/service"
	"go-fiber-starter/pkg/config"
	"go-fiber-starter/pkg/db"
	"go-fiber-starter/pkg/logger"
	"go.uber.org/zap"
	"io"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type request func(string, string, string, string, int) map[string]any

func setup(t *testing.T) (request, string, string) {
	old, prev, log, makeErr := db.DB, config.Current, logger.Logger, huma.NewError
	t.Cleanup(func() { db.DB = old; config.Current = prev; logger.Logger = log; huma.NewError = makeErr })
	logger.Logger = zap.NewNop().Sugar()
	config.Current.Database = config.DatabaseConfig{Path: filepath.Join(t.TempDir(), "test.sqlite")}
	config.Current.Jwt.Expiration = 3600
	config.Current.Jwt.Secret = "test"
	if e := db.Init(); e != nil {
		t.Fatal(e)
	}
	pool, _ := db.DB.DB()
	t.Cleanup(func() { pool.Close() })
	app := fiber.New()
	c := huma.DefaultConfig("test", "1")
	c.CreateHooks = nil
	api := humafiber.New(app, c)
	huma.NewError = common.NewProblem
	api.UseMiddleware(auth.NewAuthMiddleware(api))
	library.RegisterRoutes(api)
	zone, _ := time.LoadLocation("Asia/Shanghai")
	handlers{func() time.Time { return time.Date(2026, 12, 17, 10, 0, 0, 0, zone) }, zone}.register(api)
	token := func(name string) string {
		u := user.User{Username: name}
		if e := db.DB.Create(&u).Error; e != nil {
			t.Fatal(e)
		}
		s, e := service.GenerateJWT(&u)
		if e != nil {
			t.Fatal(e)
		}
		return s
	}
	return func(method, path, body, auth string, status int) map[string]any {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		if auth != "" {
			r.Header.Set("Authorization", "Bearer "+auth)
		}
		r.Header.Set("Content-Type", "application/json")
		resp, e := app.Test(r)
		if e != nil {
			t.Fatal(e)
		}
		defer resp.Body.Close()
		raw, _ := io.ReadAll(resp.Body)
		if resp.StatusCode != status {
			t.Fatalf("%s %d %s", path, resp.StatusCode, raw)
		}
		var out map[string]any
		if len(raw) > 0 {
			if e = json.Unmarshal(raw, &out); e != nil {
				t.Fatal(e)
			}
		}
		return out
	}, token("a"), token("b")
}

func TestStudyHTTP(t *testing.T) {
	req, a, b := setup(t)
	id := req("POST", "/api/documents", `{"title":"A","content":"","folderId":null,"tagNames":[],"parentId":null}`, a, 201)["id"].(string)
	path := "/api/documents/" + id
	payload := `{"mastery":"fuzzy","reviewVersion":1}`
	set := func(year int) {
		db.DB.Model(&k.Document{}).Where("id=?", id).UpdateColumn("next_review_at", time.Date(year, 1, 1, 0, 0, 0, 0, time.UTC))
	}
	set(2027)
	req("POST", path+"/reviews", payload, a, 409)
	set(2026)
	req("PUT", path+"/mastery", strings.Replace(payload, "fuzzy", "bad", 1), a, 422)
	req("GET", path+"/reviews", "", b, 404)
	if req("GET", "/api/reviews/due", "", a, 200)["total"] != float64(1) {
		t.Fatal("队列")
	}
	v := req("POST", path+"/reviews", payload, a, 201)
	if v["review"].(map[string]any)["nextReviewAt"] != "2026-12-17T16:00:00Z" {
		t.Fatal(v)
	}
	if req("POST", path+"/reviews", payload, a, 409)["code"] != "already_reviewed" {
		t.Fatal("重复")
	}
	req("GET", path+"/reviews", "", a, 200)
	req("PUT", path+"/mastery", strings.Replace(payload, "1", "2", 1), a, 200)
	spec, _ := json.Marshal(req("GET", "/openapi.json", "", a, 200))
	for _, op := range []string{"list-due", "set-mastery", "complete-review", "list-reviews"} {
		if !strings.Contains(string(spec), op) {
			t.Fatal(op)
		}
	}
}
