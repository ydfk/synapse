package service

import (
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	"gorm.io/gorm"
	"strings"
)

type Library struct {
	DB    *gorm.DB
	Owner uuid.UUID
}
type FolderWrite struct {
	ParentID *uuid.UUID
	Name     string
	Position int
}

func validateBranch(all []k.Folder, id uuid.UUID, parent *uuid.UUID) error {
	parents := map[uuid.UUID]*uuid.UUID{}
	children := map[uuid.UUID][]uuid.UUID{}
	for _, f := range all {
		parents[f.Id] = f.ParentID
		if f.ParentID != nil {
			children[*f.ParentID] = append(children[*f.ParentID], f.Id)
		}
	}
	depth := 1
	seen := map[uuid.UUID]bool{id: true}
	for parent != nil {
		if seen[*parent] {
			return Fail(422, "folder_cycle", "不能移到自身或后代目录")
		}
		seen[*parent] = true
		next, ok := parents[*parent]
		if !ok {
			return gorm.ErrRecordNotFound
		}
		depth++
		parent = next
	}
	level := []uuid.UUID{id}
	for len(level) > 0 {
		if depth > 32 {
			return Fail(422, "folder_depth", "目录最多 32 层")
		}
		var next []uuid.UUID
		for _, current := range level {
			next = append(next, children[current]...)
		}
		level = next
		depth++
	}
	return nil
}
func (l Library) WriteFolder(id uuid.UUID, v int64, in FolderWrite) (k.Folder, error) {
	var f k.Folder
	name, e := cleanName(in.Name, 80)
	if e != nil || in.Position < 0 || in.Position > 1000000 {
		return f, invalid()
	}
	e = l.DB.Transaction(func(tx *gorm.DB) error {
		var all []k.Folder
		if err := tx.Where("owner_id = ?", l.Owner).Find(&all).Error; err != nil {
			return err
		}
		if id != uuid.Nil {
			if err := tx.First(&f, "id=? AND owner_id=?", id, l.Owner).Error; err != nil {
				return err
			}
			if v != f.Version {
				return conflict(f.Version)
			}
		}
		if err := validateBranch(all, id, in.ParentID); err != nil {
			return err
		}
		f.OwnerID = l.Owner
		f.Name = name
		f.NameKey = strings.ToLower(name)
		f.Position = in.Position
		f.ParentID = in.ParentID
		f.ParentKey = "root"
		if in.ParentID != nil {
			f.ParentKey = in.ParentID.String()
		}
		if id == uuid.Nil {
			return tx.Create(&f).Error
		}
		f.Version++
		r := tx.Model(&f).Where("owner_id=? AND version=?", l.Owner, v).Select("Name", "NameKey", "Position", "ParentID", "ParentKey", "Version", "UpdatedAt").Updates(&f)
		if r.Error != nil {
			return r.Error
		}
		if r.RowsAffected != 1 {
			return conflict(v)
		}
		return nil
	})
	return f, e
}
func (l Library) DeleteFolder(id uuid.UUID, v int64) error {
	return l.DB.Transaction(func(tx *gorm.DB) error {
		var f k.Folder
		if e := tx.First(&f, "id=? AND owner_id=?", id, l.Owner).Error; e != nil {
			return e
		}
		if f.Version != v {
			return conflict(f.Version)
		}
		for _, q := range []*gorm.DB{tx.Model(&k.Folder{}).Where("parent_id=?", id), tx.Model(&k.Document{}).Where("folder_id=?", id)} {
			var count int64
			if e := q.Where("owner_id=?", l.Owner).Count(&count).Error; e != nil {
				return e
			}
			if count != 0 {
				return Fail(409, "folder_not_empty", "请先移出子目录和文档")
			}
		}
		return tx.Where("owner_id=? AND version=?", l.Owner, v).Delete(&f).Error
	})
}
