package library

import (
	"github.com/danielgtaylor/huma/v2"
	"go-fiber-starter/internal/api/common"
)

func RegisterRoutes(api huma.API) {
	huma.Register(api, common.Operation("get-relations", "GET", "/documents/{id}/relations", 200), common.WithLibrary(GetRelations))
	huma.Register(api, common.Operation("get-tree", "GET", "/tree", 200), common.WithLibrary(GetTree))
	huma.Register(api, common.Operation("create-folder", "POST", "/folders", 201, 409), common.WithLibrary(CreateFolder))
	huma.Register(api, common.Operation("replace-folder", "PUT", "/folders/{id}", 200, 409), common.WithLibrary(ReplaceFolder))
	huma.Register(api, common.Operation("delete-folder", "DELETE", "/folders/{id}", 204, 409), common.WithLibrary(DeleteFolder))
	huma.Register(api, common.Operation("list-tags", "GET", "/tags", 200), common.WithLibrary(ListTags))

	create := common.Operation("create-document", "POST", "/documents", 201)
	replace := common.Operation("replace-document", "PUT", "/documents/{id}", 200, 409)
	create.MaxBodyBytes = 4<<20 + 1
	replace.MaxBodyBytes = create.MaxBodyBytes
	huma.Register(api, create, common.WithLibrary(CreateDocument))
	huma.Register(api, replace, common.WithLibrary(ReplaceDocument))
	huma.Register(api, common.Operation("list-documents", "GET", "/documents", 200), common.WithLibrary(ListDocuments))
	huma.Register(api, common.Operation("get-document", "GET", "/documents/{id}", 200), common.WithLibrary(GetDocument))
	huma.Register(api, common.Operation("delete-document", "DELETE", "/documents/{id}", 204, 409), common.WithLibrary(DeleteDocument))
	export := common.Operation("export-document", "GET", "/documents/{id}/export", 200, 409)
	export.Responses = map[string]*huma.Response{"200": {Description: "Markdown 或离线包", Content: map[string]*huma.MediaType{"text/markdown": {Schema: &huma.Schema{Type: "string"}}, "application/zip": {Schema: &huma.Schema{Type: "string", Format: "binary"}}}}}
	huma.Register(api, export, common.WithLibrary(ExportDocument))
}
