package knowledge

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/base"
	"go-fiber-starter/internal/model/user"
)

type DocumentLink struct {
	base.BaseModel
	OwnerID   uuid.UUID `gorm:"type:char(36);not null;index:ix_link_lookup"`
	SourceID  uuid.UUID `gorm:"type:char(36);not null;uniqueIndex:uq_link"`
	Kind      string    `gorm:"size:8;not null;uniqueIndex:uq_link;index:ix_link_lookup"`
	TargetKey string    `gorm:"size:320;not null;uniqueIndex:uq_link;index:ix_link_lookup"`
	Label     string    `gorm:"size:160;not null"`
	Owner     user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
	Source    Document  `gorm:"foreignKey:SourceID;references:Id;constraint:OnDelete:CASCADE" json:"-"`
}
