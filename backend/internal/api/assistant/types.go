package assistant

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/internal/service"
)

type SaveAISettingsInput struct{ Body service.SettingsWrite }
type SettingsOutput struct {
	Cache string `header:"Cache-Control"`
	Body  service.Settings
}

type HistoryInput struct {
	ID uuid.UUID `path:"id"`
	common.Pagination
}
type HistoryOutput struct {
	Cache string `header:"Cache-Control"`
	Body  common.Page[service.Turn]
}
type ChatInput struct {
	ID   uuid.UUID `path:"id"`
	Body service.Ask
}

type DistillInput struct {
	ID   uuid.UUID `path:"id"`
	Body struct {
		DocumentVersion int64     `json:"documentVersion" minimum:"1"`
		TurnID          uuid.UUID `json:"turnId"`
	}
}
type DistillResult struct {
	DocumentVersion int64  `json:"documentVersion"`
	Markdown        string `json:"markdown"`
}
type DistillOutput struct{ Body DistillResult }

type RecommendInput struct {
	ID   uuid.UUID `path:"id"`
	Body struct {
		DocumentVersion int64 `json:"documentVersion" minimum:"1"`
	}
}
type RecommendResult struct {
	DocumentVersion int64           `json:"documentVersion"`
	Items           []service.Topic `json:"items"`
}
type RecommendOutput struct{ Body RecommendResult }

type DraftInput struct {
	ID   uuid.UUID `path:"id"`
	Body struct {
		DocumentVersion int64  `json:"documentVersion" minimum:"1"`
		Title           string `json:"title" minLength:"1" maxLength:"160"`
	}
}
type DraftResult struct {
	DocumentVersion int64  `json:"documentVersion"`
	Title           string `json:"title"`
	Content         string `json:"content"`
}
type DraftOutput struct{ Body DraftResult }
