package media

import (
	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humafiber"
	"go-fiber-starter/internal/api/common"
)

func RegisterRoutes(api huma.API) {
	upload := common.Operation("upload-image", "POST", "/documents/{id}/images", 201)
	upload.MaxBodyBytes = 6 << 20
	upload.Middlewares = huma.Middlewares{func(c huma.Context, next func(huma.Context)) {
		if len(humafiber.Unwrap(c).BodyRaw()) > 6<<20 {
			huma.WriteErr(api, c, 413, "上传请求过大")
			return
		}
		next(c)
	}}
	huma.Register(api, upload, common.WithLibrary(UploadImage))
	get := common.Operation("read-image", "GET", "/images/{id}", 200)
	get.Responses = map[string]*huma.Response{"200": {Description: "私有图片", Content: map[string]*huma.MediaType{"image/png": {Schema: &huma.Schema{Type: "string", Format: "binary"}}, "image/jpeg": {Schema: &huma.Schema{Type: "string", Format: "binary"}}}}}
	huma.Register(api, get, common.WithLibrary(ReadImage))
}
