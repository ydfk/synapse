package common

import (
	"context"
	"go-fiber-starter/internal/model/user"
	"go-fiber-starter/pkg/db"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"testing"
)

func TestOwner(t *testing.T) {
	old := db.DB
	defer func() { db.DB = old }()
	var err error
	db.DB, err = gorm.Open(sqlite.Open(":memory:"))
	if err != nil {
		t.Fatal(err)
	}
	pool, _ := db.DB.DB()
	defer pool.Close()
	u := user.User{Username: "test"}
	if db.DB.AutoMigrate(&u) != nil || db.DB.Create(&u).Error != nil {
		t.Fatal("准备账户失败")
	}
	if _, err = OwnerID(context.Background()); err == nil {
		t.Fatal("缺少身份")
	}
	if _, err = verifyOwner("bad"); err == nil {
		t.Fatal("无效身份")
	}
	if id, e := verifyOwner(u.Id.String()); e != nil || id != u.Id {
		t.Fatal(e)
	}
	db.DB.Delete(&u)
	if _, err = verifyOwner(u.Id.String()); err == nil {
		t.Fatal("账户已删除")
	}
}
