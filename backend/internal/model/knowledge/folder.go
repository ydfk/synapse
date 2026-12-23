package knowledge

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/base"
	"go-fiber-starter/internal/model/user"
)

type Folder struct {
	base.BaseModel
	OwnerID   uuid.UUID  `gorm:"type:char(36);not null;uniqueIndex:uq_folder_name;index:ix_folder_parent"`
	ParentID  *uuid.UUID `gorm:"type:char(36);index:ix_folder_parent"`
	ParentKey string     `gorm:"size:36;not null;uniqueIndex:uq_folder_name"`
	Name      string     `gorm:"size:80;not null"`
	NameKey   string     `gorm:"size:160;not null;uniqueIndex:uq_folder_name"`
	Position  int        `gorm:"not null;default:0"`
	Version   int64      `gorm:"not null;default:1"`
	Owner     user.User  `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
	Parent    *Folder    `gorm:"foreignKey:ParentID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
}
