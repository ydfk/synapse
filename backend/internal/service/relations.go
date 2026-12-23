package service

import (
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	"gorm.io/gorm"
	"sort"
	"strings"
)

type Outgoing struct {
	Kind       string        `json:"kind"`
	Key        string        `json:"key"`
	Label      string        `json:"label"`
	Status     string        `json:"status"`
	Candidates []DocumentRef `json:"candidates"`
}
type Relations struct {
	Parent    *DocumentRef  `json:"parent"`
	Children  []DocumentRef `json:"children"`
	Outgoing  []Outgoing    `json:"outgoing"`
	Backlinks []DocumentRef `json:"backlinks"`
}

func (l Library) Relations(id uuid.UUID) (Relations, error) {
	result := Relations{Children: []DocumentRef{}, Outgoing: []Outgoing{}, Backlinks: []DocumentRef{}}
	err := l.DB.Transaction(func(tx *gorm.DB) error {
		var d k.Document
		if e := tx.Select("id", "title_key", "parent_id").First(&d, "owner_id=? AND id=?", l.Owner, id).Error; e != nil {
			return e
		}
		folders, docs, e := (Library{DB: tx, Owner: l.Owner}).Tree()
		if e != nil {
			return e
		}
		paths := map[uuid.UUID]k.Folder{}
		for _, f := range folders {
			paths[f.Id] = f
		}
		path := func(ref DocumentRef) string {
			p := ""
			for ptr := ref.FolderID; ptr != nil; {
				f, ok := paths[*ptr]
				if !ok {
					break
				}
				p = f.Name + "/" + p
				ptr = f.ParentID
			}
			return p
		}
		sort.Slice(docs, func(i, j int) bool {
			a, b := docs[i], docs[j]
			p, q := path(a), path(b)
			if p != q {
				return p < q
			}
			if a.Title != b.Title {
				return a.Title < b.Title
			}
			return a.ID.String() < b.ID.String()
		})
		targets := map[string][]DocumentRef{}
		for _, doc := range docs {
			if d.ParentID != nil && doc.ID == *d.ParentID {
				result.Parent = &doc
			}
			for _, key := range []string{"id:" + doc.ID.String(), "title:" + strings.ToLower(doc.Title)} {
				targets[key] = append(targets[key], doc)
			}
		}
		var children []uuid.UUID
		if e = tx.Model(&k.Document{}).Where("owner_id=? AND parent_id=?", l.Owner, id).Pluck("id", &children).Error; e != nil {
			return e
		}
		child, back := map[uuid.UUID]bool{}, map[uuid.UUID]bool{}
		for _, key := range children {
			child[key] = true
		}
		var links []k.DocumentLink
		if e = tx.Where("owner_id=? AND (source_id=? OR (kind='title' AND target_key=?) OR (kind='id' AND target_key=?))", l.Owner, id, d.TitleKey, id.String()).Order("kind,target_key").Find(&links).Error; e != nil {
			return e
		}
		for _, link := range links {
			candidates := targets[link.Kind+":"+link.TargetKey]
			if link.SourceID != id {
				if len(candidates) == 1 && candidates[0].ID == id {
					back[link.SourceID] = true
				}
				continue
			}
			status := "ambiguous"
			switch len(candidates) {
			case 0:
				status = "missing"
				candidates = []DocumentRef{}
			case 1:
				status = "resolved"
			}
			result.Outgoing = append(result.Outgoing, Outgoing{link.Kind, link.TargetKey, link.Label, status, candidates})
		}
		for _, doc := range docs {
			if child[doc.ID] {
				result.Children = append(result.Children, doc)
			}
			if back[doc.ID] {
				result.Backlinks = append(result.Backlinks, doc)
			}
		}
		return nil
	})
	return result, err
}
