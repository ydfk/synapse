package service

import (
	"fmt"
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/internal/model/user"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"testing"
)

func libraries(t *testing.T) (Library, Library) {
	db, e := gorm.Open(sqlite.Open(":memory:?_foreign_keys=on"), &gorm.Config{TranslateError: true, Logger: logger.Discard})
	if e != nil {
		t.Fatal(e)
	}
	pool, _ := db.DB()
	pool.SetMaxOpenConns(1)
	t.Cleanup(func() { pool.Close() })
	if e = db.AutoMigrate(&user.User{}, &k.Folder{}, &k.Tag{}, &k.Document{}, &k.DocumentTag{}, &k.Asset{}, &k.DocumentLink{}); e != nil {
		t.Fatal(e)
	}
	makeUser := func() Library {
		u := user.User{Username: uuid.NewString()}
		if e := db.Create(&u).Error; e != nil {
			t.Fatal(e)
		}
		return Library{db, u.Id}
	}
	return makeUser(), makeUser()
}
func TestFolderTree(t *testing.T) {
	a, b := libraries(t)
	root, e := a.WriteFolder(uuid.Nil, 0, FolderWrite{Name: "Vue"})
	if e != nil {
		t.Fatal(e)
	}
	if _, e = a.WriteFolder(uuid.Nil, 0, FolderWrite{Name: "vue"}); e == nil {
		t.Fatal("同层重名")
	}
	child, e := a.WriteFolder(uuid.Nil, 0, FolderWrite{Name: "Vue", ParentID: &root.Id})
	if e != nil {
		t.Fatal(e)
	}
	if _, e = a.WriteFolder(root.Id, 1, FolderWrite{Name: "Vue", ParentID: &child.Id}); e == nil {
		t.Fatal("环")
	}
	if _, e = b.WriteFolder(child.Id, 1, FolderWrite{Name: "B"}); e == nil {
		t.Fatal("越权")
	}
	if e = a.DeleteFolder(root.Id, 1); e == nil {
		t.Fatal("非空目录")
	}
	for i := 3; i <= 33; i++ {
		child, e = a.WriteFolder(uuid.Nil, 0, FolderWrite{Name: fmt.Sprint(i), ParentID: &child.Id})
		if (e == nil) != (i <= 32) {
			t.Fatal(i, e)
		}
	}
	m, e := a.WriteFolder(root.Id, 1, FolderWrite{Name: "JS"})
	if e != nil || m.Version != 2 {
		t.Fatal(e)
	}
}
