package service

import (
	"encoding/json"
	"github.com/google/uuid"
	"strings"
	"testing"
)

func TestCatalog(t *testing.T) {
	a, b := libraries(t)
	for _, s := range []string{"z", "a"} {
		if _, e := a.WriteFolder(uuid.Nil, 0, FolderWrite{Name: s}); e != nil {
			t.Fatal(e)
		}
	}
	f, d, e := a.Tree()
	if e != nil || len(f) != 2 || f[0].Name != "a" || d == nil {
		t.Fatal(e)
	}
	f, d, e = b.Tree()
	if e != nil || len(f) != 0 || f == nil || d == nil {
		t.Fatal(e)
	}
	tags, e := a.Tags()
	if tags == nil || e != nil {
		t.Fatal(e)
	}
	raw, _ := json.Marshal(DocumentRef{})
	if strings.Contains(string(raw), "content") {
		t.Fatal("泄露正文")
	}
}
