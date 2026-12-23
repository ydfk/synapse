package assistant

import (
	"encoding/json"
	"github.com/google/uuid"
	"go-fiber-starter/internal/service"
	"io"
	"net/http"
	"strings"
	"testing"
)

type upstream func(*http.Request) (*http.Response, error)

func (u upstream) RoundTrip(r *http.Request) (*http.Response, error) { return u(r) }
func assistantFixture(t *testing.T, body *string) (fixture, string) {
	f := setupWith(t, service.AIClient{Transport: upstream(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(*body))}, nil
	})})
	f.call(t, "PUT", "/api/settings/ai", f.token, settings, 200)
	d, e := f.l.CreateDocument(service.DocWrite{Title: "Vue", TagNames: []string{}}, nil)
	if e != nil {
		t.Fatal(e)
	}
	return f, "/api/documents/" + d.Document.Id.String()
}
func TestChatHTTP(t *testing.T) {
	raw := "data: {}\n\n"
	f, path := assistantFixture(t, &raw)
	path += "/chat"
	ask := `{"turnId":"` + uuid.NewString() + `","documentVersion":1,"question":"问题","context":{"mode":"document"}}`
	f.call(t, "POST", path+"/stream", f.other, ask, 404)
	stream := func() string { return f.call(t, "POST", path+"/stream", f.token, ask, 200) }
	if s := stream(); !strings.Contains(s, "event: error") || strings.Contains(s, "event: done") {
		t.Fatal(s)
	}
	raw = `data: {"choices":[{"delta":{"content":"回答"}}]}` + "\n\ndata: [DONE]\n\n"
	s := stream()
	var page struct{ Items []service.Turn }
	if json.Unmarshal([]byte(f.call(t, "GET", path, f.token, "", 200)), &page) != nil || len(page.Items) != 1 || !strings.Contains(s, page.Items[0].Answer.ID.String()) || !strings.Contains(s, "event: done") {
		t.Fatal(s)
	}
	f.call(t, "POST", path+"/stream", f.token, ask, 409)
	var spec struct {
		Paths map[string]struct {
			Post struct {
				Responses map[string]struct{ Content map[string]any }
			}
		}
	}
	json.Unmarshal([]byte(f.call(t, "GET", "/openapi.json", f.token, "", 200)), &spec)
	c := spec.Paths["/api/documents/{id}/chat/stream"].Post.Responses["200"].Content
	if len(c) != 1 || c["text/event-stream"] == nil {
		t.Fatal(c)
	}
}
