package assistant

import (
	"github.com/danielgtaylor/huma/v2"
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/internal/service"
)

func RegisterRoutes(api huma.API) { RegisterWithClient(api, service.AIClient{}) }

type handlers struct{ client service.AIClient }

func RegisterWithClient(api huma.API, client service.AIClient) {
	h := handlers{client}
	huma.Register(api, common.Operation("distill-chat", "POST", "/documents/{id}/ai/distill", 200, 409, 429, 502, 503, 504), common.WithLibrary(h.Distill))
	huma.Register(api, common.Operation("recommend-topics", "POST", "/documents/{id}/ai/recommendations", 200, 409, 429, 502, 503, 504), common.WithLibrary(h.Recommend))
	huma.Register(api, common.Operation("generate-draft", "POST", "/documents/{id}/ai/draft", 200, 409, 429, 502, 503, 504), common.WithLibrary(h.Draft))

	huma.Register(api, common.Operation("list-chat-turns", "GET", "/documents/{id}/chat", 200), common.WithLibrary(history))
	op := common.Operation("stream-chat", "POST", "/documents/{id}/chat/stream", 200, 409, 429, 502, 503, 504)
	op.Responses = map[string]*huma.Response{"200": {Description: "学习对话流", Content: map[string]*huma.MediaType{"text/event-stream": {Schema: &huma.Schema{Type: "string"}}}}}
	huma.Register(api, op, common.WithLibrary(h.chat))
	huma.Register(api, common.Operation("get-ai-settings", "GET", "/settings/ai", 200), common.WithLibrary(GetAISettings))
	huma.Register(api, common.Operation("save-ai-settings", "PUT", "/settings/ai", 200, 409, 503), common.WithLibrary(SaveAISettings))
}
