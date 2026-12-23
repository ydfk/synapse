package health

import (
	"context"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
)

const apiVersion = "1.0.0"

type Response struct {
	Status  string `json:"status" enum:"ok" doc:"服务状态"`
	Service string `json:"service" doc:"后端服务标识"`
	Version string `json:"version" doc:"API 版本"`
}

type Output struct {
	Body Response
}

func RegisterRoutes(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "get-health",
		Method:      http.MethodGet,
		Path:        "/api/health",
		Summary:     "获取服务健康状态",
		Tags:        []string{"系统"},
	}, getHealth)
}

func getHealth(_ context.Context, _ *struct{}) (*Output, error) {
	return &Output{Body: Response{
		Status:  "ok",
		Service: "go-fiber-starter",
		Version: apiVersion,
	}}, nil
}
