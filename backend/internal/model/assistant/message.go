package assistant

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/base"
	"go-fiber-starter/internal/model/knowledge"
	"go-fiber-starter/internal/model/user"
)

type ChatMessage struct {
	base.BaseModel
	OwnerID         uuid.UUID          `gorm:"type:char(36);not null;index:ix_chat_doc;uniqueIndex:uq_turn_role"`
	DocumentID      uuid.UUID          `gorm:"type:char(36);not null;index:ix_chat_doc"`
	TurnID          uuid.UUID          `gorm:"type:char(36);not null;uniqueIndex:uq_turn_role"`
	Role            string             `gorm:"size:12;not null;uniqueIndex:uq_turn_role"`
	Content         string             `gorm:"type:text;not null"`
	ContextMode     string             `gorm:"size:12;not null"`
	DocumentVersion int64              `gorm:"not null"`
	ModelName       string             `gorm:"size:128;not null"`
	Owner           user.User          `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
	Document        knowledge.Document `gorm:"foreignKey:DocumentID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}
