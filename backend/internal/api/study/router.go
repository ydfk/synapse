package study

import (
	"github.com/danielgtaylor/huma/v2"
	"go-fiber-starter/internal/api/common"
	"go-fiber-starter/pkg/config"
	"time"
)

type handlers struct {
	now  func() time.Time
	zone *time.Location
}

func RegisterRoutes(api huma.API) {
	zone, err := time.LoadLocation(config.Current.Study.Timezone)
	if err != nil {
		panic(err)
	}
	handlers{time.Now, zone}.register(api)
}
func (h handlers) register(api huma.API) {
	huma.Register(api, common.Operation("list-due", "GET", "/reviews/due", 200), common.WithLibrary(h.due))
	huma.Register(api, common.Operation("set-mastery", "PUT", "/documents/{id}/mastery", 200, 409), common.WithLibrary(h.mastery))
	huma.Register(api, common.Operation("complete-review", "POST", "/documents/{id}/reviews", 201, 409), common.WithLibrary(h.complete))
	huma.Register(api, common.Operation("list-reviews", "GET", "/documents/{id}/reviews", 200), common.WithLibrary(history))
}
