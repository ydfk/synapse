package service

import (
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	"gorm.io/gorm"
	"strings"
)

func pruneTags(tx *gorm.DB, owner uuid.UUID) error {
	return tx.Where("owner_id=? AND NOT EXISTS(SELECT 1 FROM document_tags WHERE tag_id=tags.id)", owner).Delete(&k.Tag{}).Error
}
func replaceTags(tx *gorm.DB, d k.Document, names []string) ([]k.Tag, error) {
	if e := tx.Where("document_id=?", d.Id).Delete(&k.DocumentTag{}).Error; e != nil {
		return nil, e
	}
	for _, name := range names {
		tag := k.Tag{OwnerID: d.OwnerID, Name: name, NameKey: strings.ToLower(name)}
		if e := tx.Where("owner_id=? AND name_key=?", d.OwnerID, tag.NameKey).FirstOrCreate(&tag).Error; e != nil {
			return nil, e
		}
		if e := tx.Create(&k.DocumentTag{DocumentID: d.Id, TagID: tag.Id}).Error; e != nil {
			return nil, e
		}
	}
	if e := pruneTags(tx, d.OwnerID); e != nil {
		return nil, e
	}
	return documentTags(tx, d)
}
func documentTags(tx *gorm.DB, d k.Document) ([]k.Tag, error) {
	tags := []k.Tag{}
	e := tx.Joins("JOIN document_tags dt ON dt.tag_id=tags.id").Where("dt.document_id=? AND tags.owner_id=?", d.Id, d.OwnerID).Order("tags.name_key,tags.id").Find(&tags).Error
	return tags, e
}
