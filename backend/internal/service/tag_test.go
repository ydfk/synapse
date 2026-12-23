package service

import (
	"errors"
	k "go-fiber-starter/internal/model/knowledge"
	"gorm.io/gorm"
	"testing"
)

func TestReplaceTags(t *testing.T) {
	l, _ := libraries(t)
	doc := func() k.Document {
		d := k.Document{OwnerID: l.Owner}
		if e := l.DB.Create(&d).Error; e != nil {
			t.Fatal(e)
		}
		return d
	}
	a, b := doc(), doc()
	for _, d := range []k.Document{a, b} {
		if _, e := replaceTags(l.DB, d, []string{"Vue"}); e != nil {
			t.Fatal(e)
		}
	}
	if _, e := replaceTags(l.DB, a, nil); e != nil {
		t.Fatal(e)
	}
	l.DB.Transaction(func(tx *gorm.DB) error {
		if _, e := replaceTags(tx, b, nil); e != nil {
			t.Fatal(e)
		}
		return errors.New("回滚")
	})
	tags, e := documentTags(l.DB, b)
	if e != nil || len(tags) != 1 {
		t.Fatal(e)
	}
	if _, e := replaceTags(l.DB, b, nil); e != nil {
		t.Fatal(e)
	}
	var count int64
	l.DB.Model(&k.Tag{}).Count(&count)
	if count != 0 {
		t.Fatal(count)
	}
}
