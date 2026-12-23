package service

import (
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	"gorm.io/gorm"
)

func indexLinks(tx *gorm.DB, d k.Document) error {
	var old []k.DocumentLink
	scope := func() *gorm.DB { return tx.Where("owner_id=? AND source_id=?", d.OwnerID, d.Id) }
	if e := scope().Find(&old).Error; e != nil {
		return e
	}
	targets := ParseWiki(d.Content)
	existing := map[WikiTarget]bool{}
	for _, v := range old {
		existing[WikiTarget{v.Kind, v.TargetKey, v.Label}] = true
	}
	same := len(old) == len(targets)
	var rows []k.DocumentLink
	for _, v := range targets {
		same = same && existing[v]
		rows = append(rows, k.DocumentLink{OwnerID: d.OwnerID, SourceID: d.Id, Kind: v.Kind, TargetKey: v.Key, Label: v.Label})
	}
	if same {
		return nil
	}
	if e := scope().Delete(&k.DocumentLink{}).Error; e != nil {
		return e
	}
	if len(rows) > 0 {
		return tx.CreateInBatches(rows, 80).Error
	}
	return nil
}
func BackfillLinks(db *gorm.DB) error {
	var last string
	for {
		var ids []uuid.UUID
		if e := db.Model(&k.Document{}).Where("id>?", last).Order("id").Limit(100).Pluck("id", &ids).Error; e != nil {
			return e
		}
		if len(ids) == 0 {
			return nil
		}
		for _, id := range ids {
			if e := db.Transaction(func(tx *gorm.DB) error {
				var d k.Document
				if e := tx.Select("owner_id", "id", "content").First(&d, "id=?", id).Error; e != nil {
					return e
				}
				return indexLinks(tx, d)
			}); e != nil {
				return e
			}
			last = id.String()
		}
	}
}
