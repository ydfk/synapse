package media

import (
	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
)

type UploadImageInput struct {
	ID      uuid.UUID `path:"id"`
	RawBody huma.MultipartFormFiles[struct {
		File huma.FormFile `form:"file" required:"true" contentType:"application/octet-stream"`
	}]
}
type AssetDTO struct {
	ID         uuid.UUID `json:"id"`
	DocumentID uuid.UUID `json:"documentId"`
	URL        string    `json:"url"`
	MimeType   string    `json:"mimeType"`
	SizeBytes  int64     `json:"sizeBytes"`
	Width      int       `json:"width"`
	Height     int       `json:"height"`
}
type UploadImageOutput struct{ Body AssetDTO }
type ReadImageInput struct {
	ID uuid.UUID `path:"id"`
}
type ReadImageOutput struct {
	ContentType string `header:"Content-Type"`
	Cache       string `header:"Cache-Control"`
	NoSniff     string `header:"X-Content-Type-Options"`
	Body        []byte `contentType:"image/png"`
}
