package assistant

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/base"
	"go-fiber-starter/internal/model/user"
)

type AppSetting struct {
	base.BaseModel
	OwnerID   uuid.UUID `gorm:"type:char(36);not null;uniqueIndex"`
	BaseURL   string    `gorm:"column:base_url;size:512;not null"`
	ModelName string    `gorm:"size:128;not null"`
	KeyCipher string    `gorm:"type:text;not null" json:"-"`
	Version   int64     `gorm:"not null;default:1"`
	Owner     user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
}
