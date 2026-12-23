package knowledge

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/model/base"
	"go-fiber-starter/internal/model/user"
	"time"
)

type Document struct {
	base.BaseModel
	OwnerID       uuid.UUID  `gorm:"type:char(36);not null;index:ix_doc_folder;index:ix_doc_parent;index:ix_doc_title;index:ix_doc_due"`
	FolderID      *uuid.UUID `gorm:"type:char(36);index:ix_doc_folder"`
	ParentID      *uuid.UUID `gorm:"type:char(36);index:ix_doc_parent"`
	Title         string     `gorm:"size:160;not null"`
	TitleKey      string     `gorm:"size:320;not null;index:ix_doc_title"`
	Content       string     `gorm:"type:text;not null"`
	Version       int64      `gorm:"not null;default:1"`
	Mastery       string     `gorm:"size:12;not null;default:unlearned"`
	ReviewStep    int        `gorm:"not null;default:0"`
	LastReviewAt  *time.Time
	NextReviewAt  time.Time `gorm:"not null;index:ix_doc_due"`
	ReviewVersion int64     `gorm:"not null;default:1"`
	Owner         user.User `gorm:"foreignKey:OwnerID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
	Folder        *Folder   `gorm:"foreignKey:FolderID;references:Id;constraint:OnDelete:RESTRICT" json:"-"`
	Parent        *Document `gorm:"foreignKey:ParentID;references:Id;constraint:OnDelete:SET NULL" json:"-"`
}
