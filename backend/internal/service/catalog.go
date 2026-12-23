package service

import (
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
)

type DocumentRef struct {
	ID       uuid.UUID  `json:"id"`
	Title    string     `json:"title"`
	FolderID *uuid.UUID `json:"folderId"`
}

func (l Library) Tree() ([]k.Folder, []DocumentRef, error) {
	folders := []k.Folder{}
	docs := []DocumentRef{}
	if e := l.DB.Where("owner_id=?", l.Owner).Order("position,name_key,id").Find(&folders).Error; e != nil {
		return nil, nil, e
	}
	e := l.DB.Model(&k.Document{}).Select("id,title,folder_id").Where("owner_id=?", l.Owner).Order("title_key,id").Find(&docs).Error
	return folders, docs, e
}
func (l Library) Tags() ([]k.Tag, error) {
	tags := []k.Tag{}
	e := l.DB.Where("owner_id=? AND EXISTS (SELECT 1 FROM document_tags dt JOIN documents d ON dt.document_id=d.id WHERE dt.tag_id=tags.id AND d.owner_id=?)", l.Owner, l.Owner).Order("name_key,id").Find(&tags).Error
	return tags, e
}
