package service

import (
	"github.com/google/uuid"
	"testing"
)

func TestRelations(t *testing.T) {
	a, b := libraries(t)
	create := func(l Library, title, body string) uuid.UUID {
		d, e := l.CreateDocument(DocWrite{Title: title, Content: body, TagNames: []string{}}, nil)
		if e != nil {
			t.Fatal(e)
		}
		return d.Document.Id
	}
	source := create(a, "A", "[[Vue]]")
	create(b, "Vue", "[[A]]")
	check := func(status string) {
		r, e := a.Relations(source)
		if e != nil || len(r.Outgoing) != 1 || r.Outgoing[0].Status != status || len(r.Backlinks) != 0 {
			t.Fatal(r, e)
		}
	}
	check("missing")
	target := create(a, "Vue", "[[Vue]]")
	check("resolved")
	other := create(a, "vue", "")
	check("ambiguous")
	if r, e := a.Relations(target); e != nil || len(r.Backlinks) != 0 {
		t.Fatal(r, e)
	}
	a.DeleteDocument(other, 1)
	check("resolved")
	if r, e := a.Relations(target); e != nil || len(r.Backlinks) != 1 {
		t.Fatal(r, e)
	}
	fixed := create(a, "B", "[[id:"+target.String()+"]]")
	if _, e := a.ReplaceDocument(target, 1, DocWrite{Title: "C", TagNames: []string{}}); e != nil {
		t.Fatal(e)
	}
	check("missing")
	if r, e := a.Relations(fixed); e != nil || r.Outgoing[0].Candidates[0].Title != "C" {
		t.Fatal(r, e)
	}
	if _, e := b.Relations(source); e == nil {
		t.Fatal("跨账户")
	}
}
