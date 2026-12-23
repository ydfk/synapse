package assistant

import (
	"encoding/base64"
	"encoding/json"
	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"go-fiber-starter/internal/api/auth"
	"go-fiber-starter/internal/api/common"
	k "go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/internal/model/user"
	"go-fiber-starter/internal/service"
	"go-fiber-starter/pkg/config"
	"go-fiber-starter/pkg/db"
	"go-fiber-starter/pkg/logger"
	"go.uber.org/zap"
	"go.uber.org/zap/zaptest/observer"
	"io"
	"net/http/httptest"
	"strings"
	"testing"
)

const secret = "sentinel-provider-secret"
const settings = `{"baseUrl":"https://example.org/v1","modelName":"demo","version":0,"keyAction":"replace","apiKey":"` + secret + `"}`

type fixture struct {
	app          *fiber.App
	token, other string
	l            service.Library
}

func setup(t *testing.T) fixture { return setupWith(t, service.AIClient{}) }
func setupWith(t *testing.T, client service.AIClient) fixture {
	t.Chdir(t.TempDir())
	old, prev, log, makeErr := db.DB, config.Current, logger.Logger, huma.NewError
	core, logs := observer.New(zap.DebugLevel)
	logger.Logger = zap.New(core).Sugar()
	t.Cleanup(func() {
		db.DB = old
		config.Current = prev
		logger.Logger = log
		huma.NewError = makeErr
		for _, entry := range logs.All() {
			if strings.Contains(entry.Message, secret) {
				t.Error("日志泄露")
			}
		}
	})
	config.Current.Database.Path = "test.sqlite"
	config.Current.Jwt.Expiration = 3600
	config.Current.Jwt.Secret = "test"
	config.Current.AI.AllowedBaseURLs = []string{"https://example.org/v1"}
	config.Current.AI.MasterKey = base64.StdEncoding.EncodeToString(make([]byte, 32))
	if e := db.Init(); e != nil {
		t.Fatal(e)
	}
	pool, _ := db.DB.DB()
	t.Cleanup(func() { pool.Close() })
	app := fiber.New()
	huma.NewError = common.NewProblem
	c := huma.DefaultConfig("test", "1")
	c.CreateHooks = nil
	api := humafiber.New(app, c)
	api.UseMiddleware(auth.NewAuthMiddleware(api))
	RegisterWithClient(api, client)
	u := user.User{Username: "one"}
	v := user.User{Username: "two"}
	db.DB.Create(&u)
	db.DB.Create(&v)
	a, _ := service.GenerateJWT(&u)
	b, _ := service.GenerateJWT(&v)
	return fixture{app, a, b, service.Library{DB: db.DB, Owner: u.Id}}
}
func (f fixture) call(t *testing.T, method, path, token, body string, status int) string {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	resp, e := f.app.Test(req)
	if e != nil {
		t.Fatal(e)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	if strings.Contains(string(raw), secret) {
		t.Fatal("响应泄露")
	}
	if resp.StatusCode != status {
		t.Fatal(path, resp.StatusCode, string(raw))
	}
	return string(raw)
}
func TestSettingsHTTP(t *testing.T) {
	f := setup(t)
	path := "/api/settings/ai"
	if !strings.Contains(f.call(t, "GET", path, f.token, "", 200), `"version":0`) {
		t.Fatal("初始版本")
	}
	f.call(t, "PUT", path, f.token, strings.Replace(settings, secret, strings.Repeat(secret, 300), 1), 422)
	f.call(t, "PUT", path, f.token, settings, 200)
	if !strings.Contains(f.call(t, "GET", path, f.other, "", 200), `"hasApiKey":false`) {
		t.Fatal("账户隔离")
	}
	f.call(t, "GET", "/openapi.json", f.token, "", 200)
}

func TestGenerateHTTP(t *testing.T) {
	raw := `{"choices":[{"message":{"content":"## 内容"}}]}`
	f, path := assistantFixture(t, &raw)
	id := uuid.MustParse(strings.TrimPrefix(path, "/api/documents/"))
	turn := uuid.New()
	ask := service.Ask{TurnID: turn, Question: "q", DocumentVersion: 1, Context: service.QuestionContext{Mode: "document"}}
	second, _ := f.l.CreateDocument(service.DocWrite{Title: "B", TagNames: []string{}}, nil)
	if _, e := f.l.SaveTurn(id, ask, "m", "answer"); e != nil {
		t.Fatal(e)
	}
	payload := `{"documentVersion":1,"turnId":"` + turn.String() + `"}`
	f.call(t, "POST", "/api/documents/"+second.Document.Id.String()+"/ai/distill", f.token, payload, 404)
	f.call(t, "POST", path+"/ai/distill", f.token, payload, 200)
	f.call(t, "POST", path+"/ai/draft", f.token, `{"documentVersion":1,"title":"主题"}`, 200)
	f.call(t, "POST", path+"/ai/recommendations", f.token, `{"documentVersion":1}`, 502)
	b, _ := json.Marshal(map[string]any{"choices": []any{map[string]any{"message": map[string]string{"content": `{"items":[{"title":"A","reason":"1"},{"title":"B","reason":"2"},{"title":"C","reason":"3"}]}`}}}})
	raw = string(b)
	f.call(t, "POST", path+"/ai/recommendations", f.token, `{"documentVersion":1}`, 200)
	var count int64
	f.l.DB.Model(&k.Document{}).Count(&count)
	if _, e := f.l.Source(id, 1); e != nil || count != 2 {
		t.Fatal(count, e)
	}
}
