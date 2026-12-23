package service

import (
	k "go-fiber-starter/internal/model/knowledge"
	"testing"
)

func TestBackfill(t *testing.T) {
	l, _ := libraries(t)
	v, _ := l.CreateDocument(DocWrite{Title: "a", TagNames: []string{}}, nil)
	l.DB.Model(&v.Document).UpdateColumn("content", "[[B]]")
	var first string
	for range 2 {
		if e := BackfillLinks(l.DB); e != nil {
			t.Fatal(e)
		}
		var rows []k.DocumentLink
		if l.DB.Find(&rows).Error != nil || len(rows) != 1 || rows[0].Label != "B" || first != "" && rows[0].Id.String() != first {
			t.Fatal(rows)
		}
		first = rows[0].Id.String()
	}
	if e := l.DeleteDocument(v.Document.Id, 1); e != nil {
		t.Fatal(e)
	}
	var n int64
	l.DB.Model(&k.DocumentLink{}).Count(&n)
	if n != 0 {
		t.Fatal(n)
	}
}
