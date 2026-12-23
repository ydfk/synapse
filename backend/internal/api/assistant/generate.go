package assistant

import (
	"github.com/google/uuid"
	"go-fiber-starter/internal/service"
)

func (h handlers) Distill(l service.Library, in *DistillInput) (*DistillOutput, error) {
	out, e := h.client.Generate(l, in.ID, in.Body.DocumentVersion, "distill", "", in.Body.TurnID)
	return &DistillOutput{DistillResult{in.Body.DocumentVersion, out.Content}}, e
}
func (h handlers) Recommend(l service.Library, in *RecommendInput) (*RecommendOutput, error) {
	out, e := h.client.Generate(l, in.ID, in.Body.DocumentVersion, "recommend", "", uuid.Nil)
	return &RecommendOutput{RecommendResult{in.Body.DocumentVersion, out.Items}}, e
}
func (h handlers) Draft(l service.Library, in *DraftInput) (*DraftOutput, error) {
	out, e := h.client.Generate(l, in.ID, in.Body.DocumentVersion, "draft", in.Body.Title, uuid.Nil)
	return &DraftOutput{DraftResult{in.Body.DocumentVersion, out.Title, out.Content}}, e
}
