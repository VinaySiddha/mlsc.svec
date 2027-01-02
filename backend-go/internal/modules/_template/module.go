// Package template is a copy-paste starter for adding a new feature module.
//
// How to add a new module in 3 steps:
//  1. Copy this folder to internal/modules/<your-feature>/
//  2. Rename package `template` and implement your Firestore/business logic
//  3. Register `<your-feature>.NewModule(fb.Firestore)` in cmd/api/main.go
//     (and optionally add cmd/services/<your-feature>/main.go for standalone deploy).
package template

import (
	"net/http"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
)

type Module struct {
	fs *firestore.Client
}

func NewModule(fs *firestore.Client) *Module {
	return &Module{fs: fs}
}

func (m *Module) Name() string { return "template" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	// Public route: GET /v1/example
	r.V1.Get("/example", m.listPublic)

	// Admin route: GET /v1/admin/example
	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Get("/example", m.listAdmin)
	})
}

func (m *Module) listPublic(w http.ResponseWriter, _ *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]string{"message": "public example"})
}

func (m *Module) listAdmin(w http.ResponseWriter, _ *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]string{"message": "admin example"})
}
