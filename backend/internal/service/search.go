package service

import (
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	"gorm.io/gorm/clause"
	"strings"
	"unicode/utf8"
)

type Search struct {
	Q, FolderID, TagIDs, Mastery string
	Page, PageSize               int
}

func (l Library) Search(in Search) ([]DocumentView, int64, error) {
	offset, e := PageOffset(in.Page, in.PageSize)
	if e != nil {
		return nil, 0, e
	}
	q := strings.TrimSpace(in.Q)
	if utf8.RuneCountInString(q) > 100 {
		return nil, 0, invalid()
	}
	query := l.DB.Model(&k.Document{}).Where("owner_id=?", l.Owner)
	if in.FolderID == "root" {
		query = query.Where("folder_id IS NULL")
	} else if in.FolderID != "" {
		id, e := uuid.Parse(in.FolderID)
		if e != nil {
			return nil, 0, invalid()
		}
		query = query.Where("folder_id=?", id)
	}
	if in.Mastery != "" {
		switch in.Mastery {
		case "unlearned", "fuzzy", "mastered":
			query = query.Where("mastery=?", in.Mastery)
		default:
			return nil, 0, invalid()
		}
	}
	tags, e := ParseTags(in.TagIDs)
	if e != nil {
		return nil, 0, e
	}
	if len(tags) > 0 {
		query = query.Where("id IN (SELECT document_id FROM document_tags WHERE tag_id IN ? GROUP BY document_id HAVING count(*)=?)", tags, len(tags))
	}
	if q != "" {
		query = query.Where("(instr(lower(title),lower(?))>0 OR instr(lower(content),lower(?))>0)", q, q)
	}
	var count int64
	if e := query.Count(&count).Error; e != nil {
		return nil, 0, e
	}
	if q != "" {
		query = query.Clauses(clause.OrderBy{Expression: clause.Expr{SQL: "CASE WHEN instr(lower(title),lower(?))>0 THEN 0 ELSE 1 END, updated_at DESC,id", Vars: []any{q}}})
	} else {
		query = query.Omit("content").Order("updated_at DESC,id")
	}
	var docs []k.Document
	if e = query.Offset(offset).Limit(in.PageSize).Find(&docs).Error; e != nil {
		return nil, 0, e
	}
	out, e := l.Views(docs, q)
	return out, count, e
}
func (l Library) Views(docs []k.Document, q string) ([]DocumentView, error) {
	ids := make([]uuid.UUID, len(docs))
	for i, d := range docs {
		ids[i] = d.Id
	}
	var rows []struct {
		k.Tag
		DocumentID uuid.UUID
	}
	if len(ids) > 0 {
		e := l.DB.Table("tags").Select("tags.*,dt.document_id").Joins("JOIN document_tags dt ON tags.id=dt.tag_id").Where("tags.owner_id=? AND dt.document_id IN ?", l.Owner, ids).Order("tags.name_key,tags.id").Scan(&rows).Error
		if e != nil {
			return nil, e
		}
	}
	byDoc := map[uuid.UUID][]k.Tag{}
	for _, r := range rows {
		byDoc[r.DocumentID] = append(byDoc[r.DocumentID], r.Tag)
	}
	out := make([]DocumentView, len(docs))
	for i, d := range docs {
		out[i] = DocumentView{Document: d, Tags: byDoc[d.Id]}
		if q != "" {
			body := []rune(d.Content)
			start, end := 0, 96
			index := strings.Index(asciiLower(d.Content), asciiLower(q))
			if index >= 0 {
				at := utf8.RuneCountInString(d.Content[:index])
				start = max(0, at-48)
				end = at + utf8.RuneCountInString(q) + 48
			}
			snippet := string(body[start:min(len(body), end)])
			out[i].Snippet = &snippet
		}
	}
	return out, nil
}

// 与 SQLite 默认 lower 的 ASCII 大小写规则保持一致。
func asciiLower(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= 'A' && r <= 'Z' {
			return r + 32
		}
		return r
	}, s)
}
