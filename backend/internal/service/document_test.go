package service

import (
	"github.com/google/uuid"
	"testing"
)

func TestCreateDocument(t *testing.T) {
	a, b := libraries(t)
	in := DocWrite{Title: "Vue 响应式", Content: "==重点==\r\n", TagNames: []string{"Vue", "vue"}}
	id := uuid.New()
	if _, e := a.CreateDocument(in, &id); e == nil {
		t.Fatal("来源不存在")
	}
	v, e := a.CreateDocument(in, nil)
	if e != nil {
		t.Fatal(e)
	}
	id = v.Document.Id
	v, e = a.GetDocument(id)
	if e != nil || v.Document.Content != "==重点==\n" || v.Document.Mastery != "unlearned" || v.Document.Version != 1 || len(v.Tags) != 1 {
		t.Fatal(e, v)
	}
	if _, e = b.GetDocument(id); e == nil {
		t.Fatal("跨账户")
	}
	if _, e = b.CreateDocument(in, &id); e == nil {
		t.Fatal("跨账户来源")
	}
}

func TestDocumentConflict(t *testing.T) {
	l, _ := libraries(t)
	f, _ := l.WriteFolder(uuid.Nil, 0, FolderWrite{Name: "F"})
	in := DocWrite{Title: "A", Content: "a", FolderID: &f.Id, TagNames: []string{"A"}}
	p, e := l.CreateDocument(in, nil)
	if e != nil {
		t.Fatal(e)
	}
	id := p.Document.Id
	child, e := l.CreateDocument(in, &id)
	if e != nil {
		t.Fatal(e)
	}
	in.FolderID = nil
	in.Content = ""
	in.TagNames = []string{}
	v, e := l.ReplaceDocument(id, 1, in)
	if e != nil || v.Document.FolderID != nil || v.Document.Content != "" || len(v.Tags) != 0 {
		t.Fatal(e)
	}
	if _, e = l.ReplaceDocument(id, 1, in); e == nil {
		t.Fatal("旧版本")
	}
	if e = l.DeleteDocument(id, 1); e == nil {
		t.Fatal("旧版本")
	}
	if e = l.DeleteDocument(id, 2); e != nil {
		t.Fatal(e)
	}
	v, e = l.GetDocument(child.Document.Id)
	if e != nil || v.Document.ParentID != nil || v.Document.Version != 2 || len(v.Tags) != 1 {
		t.Fatal(e)
	}
}

func TestDocumentLinkRollback(t *testing.T){
 l,_:=libraries(t)
 v,e:=l.CreateDocument(DocWrite{Title:"a",Content:"[[b]]",TagNames:[]string{}},nil);if e!=nil{t.Fatal(e)}
 l.DB.Exec("CREATE TRIGGER broken BEFORE INSERT ON document_links BEGIN SELECT RAISE(ABORT,'test'); END")
 if _,e=l.ReplaceDocument(v.Document.Id,1,DocWrite{Title:"a",Content:"[[c]]",TagNames:[]string{}});e==nil{t.Fatal("未回滚")}
 if d,e:=l.Source(v.Document.Id,1);e!=nil||d.Content!="[[b]]"{t.Fatal(e)}
 var n int64;l.DB.Table("document_links").Where("target_key=?","b").Count(&n);if n!=1{t.Fatal(n)}
}
