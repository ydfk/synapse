package common

import (
	"encoding/json"
	"github.com/danielgtaylor/huma/v2"
	"strings"
	"testing"
)

func TestProblem(t *testing.T) {
	for _, key := range []string{"password", "apiKey", "content"} {
		b, e := json.Marshal(NewProblem(422, "sentinel", &huma.ErrorDetail{Value: "sentinel", Message: "sentinel", Location: "body." + key}))
		if e != nil || strings.Contains(string(b), "sentinel") || !strings.Contains(string(b), key) {
			t.Fatal(key)
		}
	}
}
