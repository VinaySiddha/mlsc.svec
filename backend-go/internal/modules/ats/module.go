package ats

import (
	"net/http"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
)

// Module covers ATS resume screening attempts (`atsAttempts`) and requests (`atsRequests`).
type Module struct {
	fs           *firestore.Client
	geminiAPIKey string
	mail         *mailer.Client
	httpClient   *http.Client
}

func NewModule(fs *firestore.Client) *Module { return &Module{fs: fs} }
func (m *Module) Name() string               { return "ats" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.V1.Post("/ats/attempts", m.getOrInitAttempts)
	r.V1.Post("/ats/payments", m.createPayment)
	r.V1.Post("/ats/analyze", m.runAnalysis)

	r.Auth.Get("/ats/attempts/me", m.myAttempts)

	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Get("/ats/requests", m.listRequests)
		adm.Post("/ats/payments/{id}/verify", m.verifyPayment)
	})
}

func (m *Module) myAttempts(w http.ResponseWriter, r *http.Request) {
	user, ok := middleware.UserFromContext(r.Context())
	if !ok || user.UID == "" {
		httpx.Error(w, http.StatusUnauthorized, "Unauthorized.")
		return
	}
	it := m.fs.Collection("atsAttempts").Where("userId", "==", user.UID).Limit(25).Documents(r.Context())
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load ATS attempts.")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		out = append(out, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"attempts": out})
}

func (m *Module) listRequests(w http.ResponseWriter, r *http.Request) {
	it := m.fs.Collection("atsRequests").Limit(100).Documents(r.Context())
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load ATS requests.")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		out = append(out, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"requests": out})
}
