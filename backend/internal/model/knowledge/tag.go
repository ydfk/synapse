package knowledge

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/base"
	"go-fiber-starter/internal/model/user"
)

type Tag struct {
	base.BaseModel
	OwnerID uuid.UUID `gorm:"type:char(36);not null;uniqueIndex:uq_tag"`
	Name    string    `gorm:"size:32;not null"`
	NameKey string    `gorm:"size:64;not null;uniqueIndex:uq_tag"`
	Owner   user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
}

type DocumentTag struct {
	DocumentID uuid.UUID `gorm:"type:char(36);primaryKey"`
	TagID      uuid.UUID `gorm:"type:char(36);primaryKey;index:ix_tag_docs"`
	Document   Document  `gorm:"foreignKey:DocumentID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
	Tag        Tag       `gorm:"foreignKey:TagID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}
