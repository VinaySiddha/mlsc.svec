package app

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/config"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
)

// NewRouter builds the HTTP router and mounts every registered Module.
func NewRouter(cfg config.Config, authMW *middleware.Authenticator, modules []Module) http.Handler {
	r := chi.NewRouter()
	r.Use(chimw.RequestID)
	r.Use(chimw.RealIP)
	r.Use(chimw.Recoverer)
	r.Use(chimw.Timeout(30 * time.Second))
	r.Use(middleware.CORS(cfg.AllowedCORSOrigins))
	r.Use(middleware.RequestLogger)

	r.Route("/v1", func(v1 chi.Router) {
		authGroup := v1.Group(nil)
		authGroup.Use(authMW.RequireAuth)

		adminGroup := v1.Route("/admin", func(adm chi.Router) {
			adm.Use(authMW.RequireAuth)
		})

		routers := Routers{
			Root:  r,
			V1:    v1,
			Auth:  authGroup,
			Admin: adminGroup,
		}

		for _, mod := range modules {
			mod.RegisterRoutes(routers, authMW)
			slog.Info("module registered", "module", mod.Name())
		}
	})

	registerDocs(r, cfg.Env)

	r.NotFound(func(w http.ResponseWriter, _ *http.Request) {
		httpx.Error(w, http.StatusNotFound, "Route not found.")
	})

	return r
}
