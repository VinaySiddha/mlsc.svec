package events

import (
	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
)

type Module struct {
	handler *Handler
}

func NewModule(fs *firestore.Client) *Module {
	repo := NewRepository(fs)
	svc := NewService(repo)
	return &Module{handler: NewHandler(svc)}
}

func (m *Module) Name() string { return "events" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	// Public routes
	r.V1.Get("/events", m.handler.ListPublic)
	r.V1.Get("/events/{id}", m.handler.GetPublic)
	r.V1.Post("/events/{id}/register", m.handler.Register)
	r.V1.Post("/events/automation/cron", m.handler.TriggerAutomationCron)

	// Admin routes guarded by EventManagers (super_admin, admin, event_admin)
	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.EventManagers...))
		adm.Get("/events", m.handler.ListAdminWithStats)
		adm.Post("/events", m.handler.Create)
		adm.Post("/events/automation/run", m.handler.TriggerAutomationAdmin)
		adm.Put("/events/{id}", m.handler.Update)
		adm.Delete("/events/{id}", m.handler.Delete)
		adm.Get("/events/{id}/registrations", m.handler.ListRegistrations)
		adm.Get("/events/{id}/registrations/{regId}", m.handler.GetRegistration)
		adm.Delete("/events/{id}/registrations/{regId}", m.handler.DeleteRegistration)
		adm.Patch("/events/{id}/registrations/{regId}/check-in", m.handler.UpdateCheckIn)
		adm.Post("/events/{id}/reminders", m.handler.SendReminders)
		adm.Post("/events/{id}/feedback", m.handler.SendFeedback)
		adm.Get("/events/{id}/export", m.handler.ExportRegistrations)
	})
}
