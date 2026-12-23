package knowledge

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/base"
	"go-fiber-starter/internal/model/user"
)

type Asset struct {
	base.BaseModel
	OwnerID    uuid.UUID `gorm:"type:char(36);not null;index:ix_asset_doc"`
	DocumentID uuid.UUID `gorm:"type:char(36);not null;index:ix_asset_doc"`
	StorageKey string    `gorm:"size:48;not null;uniqueIndex"`
	MimeType   string    `gorm:"size:32;not null"`
	SizeBytes  int64     `gorm:"not null"`
	Width      int       `gorm:"not null"`
	Height     int       `gorm:"not null"`
	Owner      user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
	Document   Document  `gorm:"foreignKey:DocumentID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}
