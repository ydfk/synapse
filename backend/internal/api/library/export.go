package library

import (
	"bufio"
	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"github.com/google/uuid"
	"go-fiber-starter/internal/service"
	"go-fiber-starter/pkg/logger"
	"io"
	"strings"
)

type ExportDocumentInput struct {
	ID     uuid.UUID `path:"id"`
	Format string    `query:"format" default:"md" enum:"md,zip"`
}

func ExportDocument(l service.Library, in *ExportDocumentInput) (*huma.StreamResponse, error) {
	v, e := l.GetDocument(in.ID)
	if e != nil {
		return nil, e
	}
	mime := "text/markdown; charset=utf-8"
	var body io.ReadCloser = io.NopCloser(strings.NewReader(v.Document.Content))
	if in.Format == "zip" {
		archive, e := l.ExportZIP(v.Document)
		if e != nil {
			return nil, e
		}
		body = archive
		mime = "application/zip"
	}
	name := service.DownloadName(v.Document.Title, in.ID, in.Format)
	return &huma.StreamResponse{Body: func(ctx huma.Context) {
		ctx.SetHeader("Content-Type", mime)
		ctx.SetHeader("Content-Disposition", name)
		ctx.SetHeader("Cache-Control", "private, no-store")
		if err := humafiber.Unwrap(ctx).SendStreamWriter(func(w *bufio.Writer) {
			defer body.Close()
			if _, err := io.Copy(w, body); err != nil {
				logger.Warn("导出传输中断")
			}
		}); err != nil {
			body.Close()
			logger.Warn("导出传输失败")
		}
	}}, nil
}
