package db

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/internal/model/user"
	"go-fiber-starter/pkg/config"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"path/filepath"
	"testing"
)

func TestSynapseMigration(t *testing.T) {
	prev := DB
	defer func() { DB = prev }()
	for _, old := range []bool{false, true} {
		d, e := newSQLiteDialector(config.DatabaseConfig{Path: filepath.Join(t.TempDir(), "test.sqlite") + "?mode=rwc"})
		if e != nil {
			t.Fatal(e)
		}
		DB, e = gorm.Open(d, &gorm.Config{Logger: logger.Discard})
		if e != nil {
			t.Fatal(e)
		}
		pool, _ := DB.DB()
		defer pool.Close()
		u := user.User{Username: "example"}
		if old {
			if DB.AutoMigrate(&user.User{}) != nil || DB.Create(&u).Error != nil {
				t.Fatal("旧库")
			}
		}
		for range 2 {
			if e = autoMigrate(); e != nil {
				t.Fatal(e)
			}
		}
		if !old {
			if e = DB.Create(&u).Error; e != nil {
				t.Fatal(e)
			}
		}
		if _, e := GetUserById(u.Id.String()); e != nil {
			t.Fatal(e)
		}
		for q, want := range map[string]int{"select count(*) from sqlite_master where type='table' and name not like 'sqlite_%'": 10, "pragma foreign_keys": 1, "select count(*) from pragma_foreign_key_check": 0, "select count(*) from pragma_table_info('document_tags') where pk>0": 2, "select count(*) from pragma_index_list('tags') where name='uq_tag'": 1, "select count(*) from pragma_foreign_key_list('documents')": 3} {
			var got int
			if DB.Raw(q).Scan(&got).Error != nil || got != want {
				t.Fatalf("%s: %d", q, got)
			}
		}
		for i, owner := range []uuid.UUID{u.Id, u.Id, uuid.New()} {
			err := DB.Create(&knowledge.Tag{OwnerID: owner, Name: "Vue", NameKey: "vue"}).Error
			if (err == nil) != (i == 0) {
				t.Fatal(i, err)
			}
		}
	}
}
