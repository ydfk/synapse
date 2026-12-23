package service

import (
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	"gorm.io/gorm"
	"strings"
	"time"
)

type DocWrite struct {
	Title, Content string
	FolderID       *uuid.UUID
	TagNames       []string
}
type DocumentView struct {
	Document k.Document
	Tags     []k.Tag
	Snippet  *string
}

func (l Library) GetDocument(id uuid.UUID) (DocumentView, error) {
	var v DocumentView
	if e := l.DB.First(&v.Document, "owner_id=? AND id=?", l.Owner, id).Error; e != nil {
		return v, e
	}
	tags, e := documentTags(l.DB, v.Document)
	v.Tags = tags
	return v, e
}
func (l Library) CreateDocument(in DocWrite, parent *uuid.UUID) (DocumentView, error) {
	return l.writeDocument(nil, 0, in, parent)
}
func (l Library) writeDocument(id *uuid.UUID, version int64, in DocWrite, parent *uuid.UUID) (DocumentView, error) {
	var v DocumentView
	title, e := cleanName(in.Title, 160)
	if e != nil {
		return v, e
	}
	content, e := cleanContent(in.Content)
	if e != nil {
		return v, e
	}
	names, e := cleanTags(in.TagNames)
	if e != nil {
		return v, e
	}
	e = l.DB.Transaction(func(tx *gorm.DB) error {
		if in.FolderID != nil {
			if err := tx.First(&k.Folder{}, "owner_id=? AND id=?", l.Owner, *in.FolderID).Error; err != nil {
				return err
			}
		}
		if parent != nil {
			if err := tx.Select("id").First(&k.Document{}, "owner_id=? AND id=?", l.Owner, *parent).Error; err != nil {
				return err
			}
		}
		d := &v.Document
		d.OwnerID = l.Owner
		d.ParentID = parent
		d.Title = title
		d.TitleKey = strings.ToLower(title)
		d.Content = content
		d.FolderID = in.FolderID
		d.NextReviewAt = time.Now().UTC()
		d.CreatedAt = d.NextReviewAt
		if id == nil {
			if err := tx.Create(d).Error; err != nil {
				return err
			}
		} else {
			result := tx.Model(&k.Document{}).Where("owner_id=? AND id=? AND version=?", l.Owner, *id, version).Updates(map[string]any{"folder_id": in.FolderID, "title": title, "title_key": d.TitleKey, "content": content, "version": version + 1})
			if result.Error != nil {
				return result.Error
			}
			*d = k.Document{}
			if err := tx.First(d, "owner_id=? AND id=?", l.Owner, *id).Error; err != nil {
				return err
			}
			if result.RowsAffected != 1 {
				return conflict(d.Version)
			}
		}
		tags, err := replaceTags(tx, *d, names)
		v.Tags = tags
if err!=nil{return err};return indexLinks(tx,*d)
	})
	return v, e
}

func (l Library) ReplaceDocument(id uuid.UUID, v int64, in DocWrite) (DocumentView, error) {
	return l.writeDocument(&id, v, in, nil)
}
func (l Library) DeleteDocument(id uuid.UUID, v int64) error {
	var assets []k.Asset
	err := l.DB.Transaction(func(tx *gorm.DB) error {
		if e := tx.Where("document_id=? AND owner_id=?", id, l.Owner).Find(&assets).Error; e != nil {
			return e
		}
		var d k.Document
		if e := tx.First(&d, "owner_id=? AND id=?", l.Owner, id).Error; e != nil {
			return e
		}
		if v != d.Version {
			return conflict(d.Version)
		}
		if e := tx.Model(&k.Document{}).Where("owner_id=? AND parent_id=?", l.Owner, id).Updates(map[string]any{"parent_id": nil, "version": gorm.Expr("version+1")}).Error; e != nil {
			return e
		}
		r := tx.Where("owner_id=? AND version=?", l.Owner, v).Delete(&d)
		if r.Error != nil {
			return r.Error
		}
		if r.RowsAffected != 1 {
			return conflict(d.Version)
		}
		return pruneTags(tx, l.Owner)
	})
	if err == nil {
		for _, a := range assets {
			removeAsset(a)
		}
	}
	return err
}

