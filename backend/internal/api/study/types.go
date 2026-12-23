package study

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/internal/service"
	"time"
)

type DueItem struct {
	common.Summary
	Overdue bool `json:"overdue"`
}
type DueOutput struct {
	Body struct {
		common.Page[DueItem]
		Today        string `json:"today"`
		Timezone     string `json:"timezone"`
		OverdueCount int64  `json:"overdueCount"`
	}
}
type ReviewInput struct {
	ID   uuid.UUID `path:"id"`
	Body service.ReviewInput
}
type MasteryOutput struct{ Body common.ReviewState }
type LogEntry struct {
	ID           uuid.UUID `json:"id"`
	DocumentID   uuid.UUID `json:"documentId"`
	ReviewDay    string    `json:"reviewDay"`
	ReviewedAt   time.Time `json:"reviewedAt"`
	Mastery      string    `json:"mastery"`
	IntervalDays int       `json:"intervalDays"`
	StepAfter    int       `json:"stepAfter"`
	NextReviewAt time.Time `json:"nextReviewAt"`
}
type CompleteOutput struct {
	Body struct {
		Review common.ReviewState `json:"review"`
		Log    LogEntry           `json:"log"`
	}
}
type HistoryInput struct {
	ID uuid.UUID `path:"id"`
	common.Pagination
}
type HistoryOutput struct{ Body common.Page[LogEntry] }
