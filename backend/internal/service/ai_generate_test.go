package service

import (
	"encoding/json"
	"testing"
)

func TestValidateTopics(t *testing.T) {
	for _, titles := range []string{"ab", "abc", "abcdef", "abA", "abx"} {
		items := []Topic{}
		for _, r := range titles {
			items = append(items, Topic{string(r), "reason"})
		}
		b, _ := json.Marshal(map[string]any{"items": items})
		raw, _ := json.Marshal(map[string]any{"choices": []any{map[string]any{"message": map[string]string{"content": string(b)}}}})
		_, e := parseGeneration(raw, "recommend", "x")
		if (e == nil) != (titles == "abc") {
			t.Fatal(titles, e)
		}
	}
}
