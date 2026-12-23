package service

import (
	"fmt"
	k "go-fiber-starter/internal/model/knowledge"
	"testing"
	"time"
)

func TestSearch(t *testing.T) {
	l, b := libraries(t)
	v, e := l.CreateDocument(DocWrite{Title: "Java", Content: "响应式 C# %_", TagNames: []string{"one", "two"}}, nil)
	if e != nil {
		t.Fatal(e)
	}
	for _, q := range []string{"java", "响", "响应式", "C#", "%", "_"} {
		in := Search{Q: q, Page: 1, PageSize: 20, TagIDs: v.Tags[0].Id.String() + "," + v.Tags[1].Id.String()}
		hits, n, e := l.Search(in)
		if e != nil || n != 1 || len(hits) != 1 || len(hits[0].Tags) != 2 || hits[0].Snippet == nil {
			t.Fatal(q, n, e)
		}
		if _, n, e = b.Search(Search{Q: q, Page: 1, PageSize: 1}); e != nil || n != 0 {
			t.Fatal(n, e)
		}
	}
	docs := make([]k.Document, 1000)
	for i := range docs {
		docs[i] = k.Document{OwnerID: l.Owner, Title: fmt.Sprint(i), Content: "响应式"}
	}
	if e = l.DB.CreateInBatches(&docs, 40).Error; e != nil {
		t.Fatal(e)
	}
	start := time.Now()
	first, n, e := l.Search(Search{Q: "响应式", Page: 1, PageSize: 20})
	t.Log("千篇检索", time.Since(start))
	second, _, err := l.Search(Search{Q: "响应式", Page: 2, PageSize: 20})
	if e != nil || err != nil || n != 1001 || first[0].Document.Id == second[0].Document.Id {
		t.Fatal(e, err, n)
	}
}
