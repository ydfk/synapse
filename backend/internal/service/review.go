package service

import (
	"errors"
	"github.com/google/uuid"
	k "go-fiber-starter/internal/model/knowledge"
	s "go-fiber-starter/internal/model/study"
	"gorm.io/gorm"
	"time"
)

type ReviewInput struct {
	Mastery string `json:"mastery" enum:"unlearned,fuzzy,mastered"`
	Version int64  `json:"reviewVersion" minimum:"1"`
}

func alreadyReviewed() error { return Fail(409, "already_reviewed", "今天已完成复习") }
func (l Library) Review(id uuid.UUID, in ReviewInput, complete bool, now time.Time, zone *time.Location) (k.Document, s.ReviewLog, error) {
	var d k.Document
	var log s.ReviewLog
	if in.Version < 1 || in.Mastery != "fuzzy" && in.Mastery != "unlearned" && in.Mastery != "mastered" {
		return d, log, invalid()
	}
	e := l.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Omit("content").First(&d, "id=? AND owner_id=?", id, l.Owner).Error; err != nil {
			return err
		}
		plan, err := ScheduleAt(now, zone, d.ReviewStep)
		if err != nil {
			return err
		}
		if complete {
			var n int64
			if err = tx.Model(&s.ReviewLog{}).Where("owner_id=? AND document_id=? AND review_day=?", l.Owner, id, plan.Day).Count(&n).Error; err != nil {
				return err
			}
			if n > 0 {
				return alreadyReviewed()
			}
		}
		if in.Version != d.ReviewVersion {
			return conflict(d.ReviewVersion)
		}
		updates := map[string]any{"mastery": in.Mastery, "review_version": in.Version + 1}
		if complete {
			if !d.NextReviewAt.Before(plan.End) {
				return Fail(409, "not_due", "尚未到复习日")
			}
			log = s.ReviewLog{OwnerID: l.Owner, DocumentID: id, ReviewDay: plan.Day, ReviewedAt: now.UTC(), Mastery: in.Mastery, IntervalDays: plan.Days, StepAfter: plan.Step, NextReviewAt: plan.Next}
			updates["last_review_at"] = log.ReviewedAt
			updates["next_review_at"] = plan.Next
			updates["review_step"] = plan.Step
		}
		result := tx.Model(&k.Document{}).Where("owner_id=? AND id=? AND review_version=?", l.Owner, id, in.Version).UpdateColumns(updates)
		if result.Error != nil {
			return result.Error
		}
		if err = tx.Omit("content").First(&d, "owner_id=? AND id=?", l.Owner, id).Error; err != nil {
			return err
		}
		if result.RowsAffected != 1 {
			return conflict(d.ReviewVersion)
		}
		if complete {
			err = tx.Create(&log).Error
			if errors.Is(err, gorm.ErrDuplicatedKey) {
				return alreadyReviewed()
			}
		}
		return err
	})
	return d, log, e
}
