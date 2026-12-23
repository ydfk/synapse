package common

import (
	"github.com/danielgtaylor/huma/v2"
	"net/http"
)

type Problem struct {
	huma.ErrorModel
	Code           string `json:"code,omitempty"`
	CurrentVersion int64  `json:"currentVersion,omitempty"`
}

func NewProblem(status int, msg string, errs ...error) huma.StatusError {
	p := &Problem{ErrorModel: huma.ErrorModel{Status: status, Title: http.StatusText(status), Detail: msg}}
	if len(errs) > 0 {
		p.Detail = "请求参数不符合要求"
		for _, err := range errs {
			if d, ok := err.(huma.ErrorDetailer); ok {
				p.Errors = append(p.Errors, &huma.ErrorDetail{Location: d.ErrorDetail().Location, Message: "参数无效"})
			}
		}
	}
	p.Code = map[int]string{400: "bad_request", 401: "unauthorized", 404: "not_found", 409: "name_conflict", 413: "too_large", 415: "unsupported_media", 422: "validation_failed", 429: "ai_busy", 500: "internal_error", 502: "provider_error", 503: "ai_unavailable", 504: "provider_timeout"}[status]
	if status >= 500 {
		p.Detail = "服务暂时不可用"
	}
	return p
}
