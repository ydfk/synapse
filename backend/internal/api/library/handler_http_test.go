package library

import (
	"encoding/json"
	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/gofiber/fiber/v3"
	"go-fiber-starter/internal/api/auth"
	"go-fiber-starter/internal/api/common"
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
	RegisterRoutes(api)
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
		if resp.Header.Get("Content-Type") == "application/zip" || strings.HasPrefix(resp.Header.Get("Content-Type"), "text/markdown") {
			return map[string]any{"raw": string(raw), "name": resp.Header.Get("Content-Disposition")}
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
func TestFolders(t *testing.T) {
	req, a, b := setup(t)
	req("GET", "/api/tree", "", "", 401)
	body := `{"parentId":null,"name":"Vue","position":0}`
	id := req("POST", "/api/folders", body, a, 201)["id"].(string)
	req("POST", "/api/folders", body, a, 409)
	req("POST", "/api/folders", "{}", a, 422)
	req("GET", "/api/tree", "", a, 200)
	req("GET", "/api/tags", "", a, 200)
	path := "/api/folders/" + id
	req("PUT", path, `{"parentId":null,"name":"JS","position":1,"version":1}`, a, 200)
	req("DELETE", path+"?version=2", "", b, 404)
	req("DELETE", path+"?version=2", "", a, 204)
	paths := req("GET", "/openapi.json", "", "", 200)["paths"].(map[string]any)
	for _, s := range []string{"/api/folders", "/api/folders/{id}", "/api/tree", "/api/tags"} {
		if paths[s] == nil {
			t.Fatal(s)
		}
	}
}

func TestDocuments(t *testing.T) {
	req, a, b := setup(t)
	path := "/api/documents"
	body := `{"title":"Vue","content":"初稿","folderId":null,"tagNames":[],"parentId":null}`
	req("POST", path, strings.Replace(body, `"folderId":null,`, "", 1), a, 422)
	d := req("POST", path, body, a, 201)
	detail := path + "/" + d["id"].(string)
	req("GET", detail, "", b, 404)
	v := req("GET", detail, "", a, 200)
	if v["content"] != "初稿" || v["version"] != float64(1) || v["ownerId"] != nil {
		t.Fatal(v)
	}
	edit := `{"title":"Java","content":"C#","folderId":null,"tagNames":["Vue"],"version":1}`
	req("PUT", detail, edit, a, 200)
	conflict := req("PUT", detail, edit, a, 409)
	if conflict["currentVersion"] != float64(2) {
		t.Fatal(conflict)
	}
	found := req("GET", path+"?q=C%23", "", a, 200)
	if found["total"] != float64(1) {
		t.Fatal(found)
	}
	req("DELETE", detail+"?version=2", "", a, 204)
	req("GET", detail, "", a, 404)
	paths := req("GET", "/openapi.json", "", "", 200)["paths"].(map[string]any)
	if paths[path] == nil || paths[path+"/{id}"] == nil {
		t.Fatal("文档契约")
	}
}

func TestExport(t *testing.T) {
	req, a, b := setup(t)
	v := req("POST", "/api/documents", `{"title":"中文","content":"# 例子\n","folderId":null,"parentId":null,"tagNames":[]}`, a, 201)
	path := "/api/documents/" + v["id"].(string) + "/export"
	req("GET", path, "", b, 404)
	archive := req("GET", path+"?format=zip", "", a, 200)
	if !strings.HasPrefix(archive["raw"].(string), "PK") {
		t.Fatal("离线包无效")
	}
	out := req("GET", path, "", a, 200)
	if out["raw"] != "# 例子\n" || out["name"] == "" {
		t.Fatal(out)
	}
	spec := req("GET", "/openapi.json", "", "", 200)
	if spec["paths"].(map[string]any)["/api/documents/{id}/export"] == nil {
		t.Fatal("导出契约")
	}
}

func TestRelationsHTTP(t *testing.T) {
	req, a, b := setup(t)
	create := func(title, content string) string {
		return req("POST", "/api/documents", `{"folderId":null,"parentId":null,"title":"`+title+`","content":"`+content+`","tagNames":[]}`, a, 201)["id"].(string)
	}
	path := "/api/documents/" + create("source", "[[A]]") + "/relations"
	req("GET", path, "", b, 404)
	create("A", "")
	create("a", "")
	result := req("GET", path, "", a, 200)
	if result["parent"] != nil || len(result["children"].([]any)) != 0 || result["outgoing"].([]any)[0].(map[string]any)["status"] != "ambiguous" {
		t.Fatal(result)
	}
	spec, _ := json.Marshal(req("GET", "/openapi.json", "", a, 200))
	if !strings.Contains(string(spec), "get-relations") {
		t.Fatal("未声明")
	}
}
