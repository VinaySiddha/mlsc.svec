package app

import (
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/go-chi/chi/v5"
)

// Routers exposes pre-scoped route groups so every module self-registers cleanly.
type Routers struct {
	Root  chi.Router // Unversioned (e.g. /healthz, /readyz)
	V1    chi.Router // Public /v1 routes
	Auth  chi.Router // Authenticated /v1 routes (any valid user)
	Admin chi.Router // Authenticated /v1/admin base (module applies RequireRole)
}

// Module is the single contract every feature module implements.
// Adding a new feature means adding a folder under internal/modules/<name>
// and registering it in cmd/api/main.go.
type Module interface {
	Name() string
	RegisterRoutes(r Routers, auth *middleware.Authenticator)
}
