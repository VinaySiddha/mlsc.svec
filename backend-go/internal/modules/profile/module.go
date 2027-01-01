package profile

import (
	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
)

type Module struct {
	handler *Handler
}

func NewModule(fs *firestore.Client) *Module {
	repo := NewRepository(fs)
	return &Module{handler: NewHandler(repo)}
}

func (m *Module) Name() string { return "profile" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.V1.Get("/profile/{username}", m.handler.GetPublicProfile)
	r.Auth.Get("/profile/me/activity", m.handler.GetMyActivity)
}
