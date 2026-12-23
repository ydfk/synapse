package media

import (
	"bytes"
	"encoding/json"
	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/gofiber/fiber/v3"
	"go-fiber-starter/internal/api/auth"
	"go-fiber-starter/internal/model/user"
	"go-fiber-starter/internal/service"
	"go-fiber-starter/pkg/config"
	"go-fiber-starter/pkg/db"
	"go-fiber-starter/pkg/logger"
	"go.uber.org/zap"
	"image"
	"image/png"
	"io"
	"mime/multipart"
	"net/http/httptest"
	"net/textproto"
	"testing"
)

func TestImages(t *testing.T) {
	t.Chdir(t.TempDir())
	logger.Logger = zap.NewNop().Sugar()
	config.Current.Database.Path = "test.sqlite"
	config.Current.Jwt.Expiration = 3600
	config.Current.Jwt.Secret = "test"
	if e := db.Init(); e != nil {
		t.Fatal(e)
	}
	pool, _ := db.DB.DB()
	defer pool.Close()
	app := fiber.New(fiber.Config{BodyLimit: 8 << 20})
	api := humafiber.New(app, huma.DefaultConfig("test", "1"))
	api.UseMiddleware(auth.NewAuthMiddleware(api))
	RegisterRoutes(api)
	u := user.User{Username: "a"}
	other := user.User{Username: "b"}
	db.DB.Create(&u)
	db.DB.Create(&other)
	a, _ := service.GenerateJWT(&u)
	b, _ := service.GenerateJWT(&other)
	l := service.Library{DB: db.DB, Owner: u.Id}
	d, e := l.CreateDocument(service.DocWrite{Title: "a", TagNames: []string{}}, nil)
	if e != nil {
		t.Fatal(e)
	}
	upload := func(raw []byte, status int) []byte {
		t.Helper()
		var form bytes.Buffer
		w := multipart.NewWriter(&form)
		part, _ := w.CreatePart(textproto.MIMEHeader{"Content-Disposition": {`form-data; name="file"; filename="../../x.png"`}, "Content-Type": {"image/png"}})
		part.Write(raw)
		w.Close()
		req := httptest.NewRequest("POST", "/api/documents/"+d.Document.Id.String()+"/images", &form)
		req.Header.Set("Content-Type", w.FormDataContentType())
		req.Header.Set("Authorization", "Bearer "+a)
		resp, e := app.Test(req)
		if e != nil {
			t.Fatal(e)
		}
		defer resp.Body.Close()
		body, _ := io.ReadAll(resp.Body)
		if resp.StatusCode != status {
			t.Fatal(resp.StatusCode, string(body))
		}
		return body
	}
	var buf bytes.Buffer
	png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 2, 3)))
	var asset AssetDTO
	if e := json.Unmarshal(upload(buf.Bytes(), 201), &asset); e != nil {
		t.Fatal(e)
	}
	upload([]byte("<svg/>"), 415)
	upload(buf.Bytes()[:10], 422)
	upload(make([]byte, service.MaxImage+1), 413)
	for token, status := range map[string]int{a: 200, b: 404, "": 401} {
		req := httptest.NewRequest("GET", asset.URL, nil)
		req.Header.Set("Authorization", "Bearer "+token)
		resp, e := app.Test(req)
		if e != nil {
			t.Fatal(e)
		}
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if resp.StatusCode != status || status == 200 && (!bytes.Equal(body, buf.Bytes()) || resp.Header.Get("X-Content-Type-Options") != "nosniff") {
			t.Fatal(status, resp.StatusCode)
		}
	}
	spec, _ := json.Marshal(api.OpenAPI())
	for _, key := range []string{"image/png", "image/jpeg", "multipart/form-data"} {
		if !bytes.Contains(spec, []byte(key)) {
			t.Fatal(key)
		}
	}
}
