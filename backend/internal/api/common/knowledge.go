package common

import (
	"context"
	"errors"
	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
	"go-fiber-starter/internal/api/auth"
	"go-fiber-starter/internal/service"
	"go-fiber-starter/pkg/db"
	"gorm.io/gorm"
	"time"
)

type DocRef = service.DocumentRef
type TagDTO struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"name"`
}
type Stamp struct {
	ID        uuid.UUID `json:"id"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func Operation(name, method, path string, status int, extra ...int) huma.Operation {
	return huma.Operation{OperationID: name, Method: method, Path: "/api" + path, DefaultStatus: status, MaxBodyBytes: 65537, Security: []map[string][]string{{auth.BearerAuthScheme: {}}}, Errors: append([]int{400, 401, 404, 413, 415, 422, 500}, extra...)}
}
func APIError(e error) error {
	if e == nil {
		return nil
	}
	var failure *service.Failure
	switch {
	case errors.As(e, &failure):
		p := NewProblem(failure.Status, failure.Detail).(*Problem)
		p.Code = failure.Code
		p.CurrentVersion = failure.CurrentVersion
		return p
	case errors.Is(e, gorm.ErrRecordNotFound):
		return huma.Error404NotFound("资源不存在")
	case errors.Is(e, gorm.ErrDuplicatedKey):
		return huma.Error409Conflict("名称重复")
	default:
		return huma.Error500InternalServerError("操作失败")
	}
}
func WithLibrary[I, O any](fn func(service.Library, *I) (*O, error)) func(context.Context, *I) (*O, error) {
	return func(ctx context.Context, in *I) (*O, error) {
		id, e := OwnerID(ctx)
		if e != nil {
			return nil, e
		}
		out, e := fn(service.Library{DB: db.DB.WithContext(ctx), Owner: id}, in)
		return out, APIError(e)
	}
}

type ReviewState struct {
	Mastery       string     `json:"mastery" enum:"unlearned,fuzzy,mastered"`
	ReviewStep    int        `json:"reviewStep"`
	ReviewVersion int64      `json:"reviewVersion"`
	LastReviewAt  *time.Time `json:"lastReviewAt" nullable:"true"`
	NextReviewAt  time.Time  `json:"nextReviewAt"`
}
type Summary struct {
	Stamp
	ReviewState
	Title    string     `json:"title"`
	FolderID *uuid.UUID `json:"folderId" nullable:"true"`
	ParentID *uuid.UUID `json:"parentId" nullable:"true"`
	Version  int64      `json:"version"`
	Tags     []TagDTO   `json:"tags"`
}

func Summarize(v service.DocumentView) Summary {
	d := v.Document
	s := Summary{Stamp: Stamp{d.Id, d.CreatedAt.UTC(), d.UpdatedAt.UTC()}, ReviewState: ReviewState{d.Mastery, d.ReviewStep, d.ReviewVersion, d.LastReviewAt, d.NextReviewAt.UTC()}, Title: d.Title, FolderID: d.FolderID, ParentID: d.ParentID, Version: d.Version, Tags: []TagDTO{}}
	for _, tag := range v.Tags {
		s.Tags = append(s.Tags, TagDTO{tag.Id, tag.Name})
	}
	return s
}

type Pagination struct {
	Page     int `query:"page" default:"1" minimum:"1"`
	PageSize int `query:"pageSize" default:"20" minimum:"1" maximum:"100"`
}
type Page[T any] struct {
	Items    []T   `json:"items"`
	Total    int64 `json:"total"`
	Page     int   `json:"page"`
	PageSize int   `json:"pageSize"`
}
