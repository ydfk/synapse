package study

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/base"
	"go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/internal/model/user"
	"time"
)

type ReviewLog struct {
	base.BaseModel
	OwnerID      uuid.UUID          `gorm:"type:char(36);not null;index:ix_review_history"`
	DocumentID   uuid.UUID          `gorm:"type:char(36);not null;index:ix_review_history;uniqueIndex:uq_review_day"`
	ReviewDay    string             `gorm:"size:10;not null;uniqueIndex:uq_review_day"`
	ReviewedAt   time.Time          `gorm:"not null;index:ix_review_history"`
	Mastery      string             `gorm:"size:12;not null"`
	IntervalDays int                `gorm:"not null"`
	StepAfter    int                `gorm:"not null"`
	NextReviewAt time.Time          `gorm:"not null"`
	Owner        user.User          `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
	Document     knowledge.Document `gorm:"foreignKey:DocumentID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}
