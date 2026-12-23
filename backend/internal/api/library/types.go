package library

import (
	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/internal/service"
)

type FolderInput struct {
	ParentID *uuid.UUID `json:"parentId" nullable:"true"`
	Name     string     `json:"name" minLength:"1" maxLength:"80"`
	Position int        `json:"position" minimum:"0" maximum:"1000000"`
}
type VersionedFolder struct {
	FolderInput
	Version int64 `json:"version" minimum:"1"`
}
type FolderDTO struct {
	common.Stamp
	VersionedFolder
}
type GetTreeOutput struct {
	Body struct {
		Folders   []FolderDTO     `json:"folders"`
		Documents []common.DocRef `json:"documents"`
	}
}
type CreateFolderInput struct{ Body FolderInput }
type ReplaceFolderInput struct {
	ID   uuid.UUID `path:"id"`
	Body VersionedFolder
}
type DeleteInput struct {
	ID      uuid.UUID `path:"id"`
	Version int64     `query:"version" required:"true" minimum:"1"`
}
type FolderOutput struct{ Body FolderDTO }
type ListTagsOutput struct {
	Body struct {
		Items []common.TagDTO `json:"items"`
	}
}

type DocWrite struct {
	Title    string     `json:"title" minLength:"1" maxLength:"160"`
	Content  string     `json:"content"`
	FolderID *uuid.UUID `json:"folderId" nullable:"true"`
	TagNames []string   `json:"tagNames" maxItems:"20" nullable:"false"`
}
type CreateDocumentInput struct {
	Body struct {
		DocWrite
		ParentID *uuid.UUID `json:"parentId" nullable:"true"`
	}
}
type ReplaceDocumentInput struct {
	ID   uuid.UUID `path:"id"`
	Body struct {
		DocWrite
		Version int64 `json:"version" minimum:"1"`
	}
}
type GetDocumentInput struct {
	ID uuid.UUID `path:"id"`
}
type DocumentOutput struct {
	Body struct {
		common.Summary
		Content string `json:"content"`
	}
}
type ListDocumentsInput struct {
	common.Pagination
	Q        string `query:"q" maxLength:"100"`
	FolderID string `query:"folderId"`
	TagIDs   string `query:"tagIds"`
	Mastery  string `query:"mastery"`
}
type SearchHit struct {
	common.Summary
	Snippet *string `json:"snippet" nullable:"true"`
}
type ListDocumentsOutput struct{ Body common.Page[SearchHit] }

type RelationsOutput struct{ Body Relations }

type Relations service.Relations

// Huma 无法直接为对象引用添加 nullable。
func (Relations) TransformSchema(_ huma.Registry, s *huma.Schema) *huma.Schema {
	s.Properties["parent"] = &huma.Schema{AnyOf: []*huma.Schema{s.Properties["parent"], {Type: "null"}}}
	return s
}
