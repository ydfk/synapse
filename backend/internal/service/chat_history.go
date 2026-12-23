package service

import (
	"errors"
	"github.com/google/uuid"
	a "go-fiber-starter/internal/model/assistant"
	k "go-fiber-starter/internal/model/knowledge"
	"gorm.io/gorm"
	"time"
)

type Message struct {
	ID              uuid.UUID `json:"id"`
	DocumentID      uuid.UUID `json:"documentId"`
	TurnID          uuid.UUID `json:"turnId"`
	Role            string    `json:"role"`
	Content         string    `json:"content"`
	ContextMode     string    `json:"contextMode"`
	DocumentVersion int64     `json:"documentVersion"`
	ModelName       string    `json:"modelName"`
	CreatedAt       time.Time `json:"createdAt"`
}
type Turn struct {
	TurnID   uuid.UUID `json:"turnId"`
	Question Message   `json:"question"`
	Answer   Message   `json:"answer"`
}

func message(m a.ChatMessage) Message {
	return Message{m.Id, m.DocumentID, m.TurnID, m.Role, m.Content, m.ContextMode, m.DocumentVersion, m.ModelName, m.CreatedAt.UTC()}
}
func turnExists() *Failure {
	return Fail(409, "turn_exists", "该轮对话已保存，请刷新历史")
}
func (l Library) CheckTurn(id uuid.UUID) error {
	var n int64
	if e := l.DB.Model(&a.ChatMessage{}).Where("owner_id=? AND turn_id=?", l.Owner, id).Count(&n).Error; e != nil {
		return e
	}
	if n > 0 {
		return turnExists()
	}
	return nil
}
func (l Library) SaveTurn(doc uuid.UUID, ask Ask, model, answer string) (Turn, error) {
	var turn Turn
	err := l.DB.Transaction(func(tx *gorm.DB) error {
		var count int64
		if e := tx.Model(&k.Document{}).Where("owner_id=? AND id=?", l.Owner, doc).Count(&count).Error; e != nil {
			return e
		}
		if count != 1 {
			return gorm.ErrRecordNotFound
		}
		q := a.ChatMessage{OwnerID: l.Owner, DocumentID: doc, TurnID: ask.TurnID, Content: ask.Question, Role: "user", ContextMode: ask.Context.Mode, DocumentVersion: ask.DocumentVersion, ModelName: model}
		r := q
		r.Role = "assistant"
		r.Content = answer
		for _, m := range []*a.ChatMessage{&q, &r} {
			if e := tx.Create(m).Error; e != nil {
				if errors.Is(e, gorm.ErrDuplicatedKey) {
					return turnExists()
				}
				return e
			}
		}
		turn = Turn{q.TurnID, message(q), message(r)}
		return nil
	})
	return turn, err
}
func (l Library) Turns(doc uuid.UUID, page, size int, only *uuid.UUID) ([]Turn, int64, error) {
	offset, e := PageOffset(page, size)
	if e != nil {
		return nil, 0, e
	}
	if e = l.DB.Select("id").First(&k.Document{}, "owner_id=? AND id=?", l.Owner, doc).Error; e != nil {
		return nil, 0, e
	}
	query := l.DB.Model(&a.ChatMessage{}).Where("owner_id=? AND document_id=? AND role='user'", l.Owner, doc)
	if only != nil {
		query = query.Where("turn_id=?", *only)
	}
	var n int64
	if e = query.Count(&n).Error; e != nil {
		return nil, 0, e
	}
	if only != nil && n == 0 {
		return nil, 0, gorm.ErrRecordNotFound
	}
	var qs, answers []a.ChatMessage
	if e = query.Order("created_at desc,turn_id desc").Limit(size).Offset(offset).Find(&qs).Error; e != nil {
		return nil, 0, e
	}
	ids := []uuid.UUID{}
	for _, q := range qs {
		ids = append(ids, q.TurnID)
	}
	if e = l.DB.Where("owner_id=? AND document_id=? AND role='assistant' AND turn_id IN ?", l.Owner, doc, ids).Find(&answers).Error; e != nil {
		return nil, 0, e
	}
	byID := map[uuid.UUID]Message{}
	for _, r := range answers {
		byID[r.TurnID] = message(r)
	}
	out := []Turn{}
	for _, q := range qs {
		answer, ok := byID[q.TurnID]
		if !ok {
			return nil, 0, errors.New("对话记录不完整")
		}
		out = append(out, Turn{q.TurnID, message(q), answer})
	}
	return out, n, nil
}
