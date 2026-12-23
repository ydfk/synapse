package service

import (
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	s "go-fiber-starter/internal/model/study"
	"time"
)

type DuePage struct {
	Items          []DocumentView
	Total, Overdue int64
	Schedule       Schedule
}

func (l Library) Due(now time.Time, z *time.Location, page, size int) (DuePage, error) {
	var out DuePage
	offset, e := PageOffset(page, size)
	if e != nil {
		return out, e
	}
	out.Schedule, e = ScheduleAt(now, z, 0)
	if e != nil {
		return out, e
	}
	q := l.DB.Model(&k.Document{}).Where("owner_id=? AND next_review_at<?", l.Owner, out.Schedule.End)
	if e = q.Count(&out.Total).Error; e != nil {
		return out, e
	}
	var docs []k.Document
	if e = q.Omit("content").Order("next_review_at,id").Offset(offset).Limit(size).Find(&docs).Error; e != nil {
		return out, e
	}
	if e = l.DB.Model(&k.Document{}).Where("owner_id=? AND next_review_at<?", l.Owner, out.Schedule.Start).Count(&out.Overdue).Error; e != nil {
		return out, e
	}
	out.Items, e = l.Views(docs, "")
	return out, e
}
func (l Library) ReviewHistory(id uuid.UUID, page, size int) ([]s.ReviewLog, int64, error) {
	off, e := PageOffset(page, size)
	if e != nil {
		return nil, 0, e
	}
	if e = l.DB.Select("id").First(&k.Document{}, "owner_id=? AND id=?", l.Owner, id).Error; e != nil {
		return nil, 0, e
	}
	var rows []s.ReviewLog
	var count int64
	q := l.DB.Model(&s.ReviewLog{}).Where("owner_id=? AND document_id=?", l.Owner, id)
	if e = q.Count(&count).Error; e != nil {
		return nil, 0, e
	}
	e = q.Order("reviewed_at desc,id desc").Offset(off).Limit(size).Find(&rows).Error
	return rows, count, e
}
