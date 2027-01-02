package notifications

import (
	"net/http"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/cache"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
)

// Module manages site announcement ticker messages (`notifications`) and HTML email delivery (Gmail SMTP).
type Module struct {
	fs    *firestore.Client
	mail  *mailer.Client
	cache *cache.TTL[[]map[string]any]
}

func NewModule(fs *firestore.Client, mail *mailer.Client) *Module {
	return &Module{fs: fs, mail: mail, cache: cache.NewTTL[[]map[string]any]()}
}

func (m *Module) Name() string { return "notifications" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.V1.Get("/notifications", m.list)

	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.ContentManagers...))
		adm.Post("/notifications", m.create)
		adm.Delete("/notifications/{id}", m.delete)
		adm.Post("/notifications/email", m.sendEmail)
	})
}

func (m *Module) list(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "public, max-age=60, s-maxage=120")
	if cached, ok := m.cache.Get("all"); ok {
		httpx.JSON(w, http.StatusOK, map[string]any{"notifications": cached})
		return
	}
	it := m.fs.Collection("notifications").OrderBy("createdAt", firestore.Desc).Limit(20).Documents(r.Context())
	defer it.Stop()
	items := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load notifications.")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		items = append(items, d)
	}
	m.cache.Set("all", items, 2*time.Minute)
	httpx.JSON(w, http.StatusOK, map[string]any{"notifications": items})
}

type createReq struct {
	Message string `json:"message"`
}

func (m *Module) create(w http.ResponseWriter, r *http.Request) {
	var req createReq
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid notification payload.")
		return
	}
	msg := strings.TrimSpace(req.Message)
	if len(msg) < 3 || len(msg) > 500 {
		httpx.Error(w, http.StatusBadRequest, "Message must be between 3 and 500 characters.")
		return
	}
	ref, _, err := m.fs.Collection("notifications").Add(r.Context(), map[string]any{
		"message":   msg,
		"createdAt": time.Now().UTC().Format(time.RFC3339),
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to add notification.")
		return
	}
	m.cache.Clear()
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": ref.ID})
}

func (m *Module) delete(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid notification ID.")
		return
	}
	if _, err := m.fs.Collection("notifications").Doc(id).Delete(r.Context()); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete notification.")
		return
	}
	m.cache.Clear()
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

type emailReq struct {
	To      []string `json:"to"`
	Subject string   `json:"subject"`
	HTML    string   `json:"html"`
}

func (m *Module) sendEmail(w http.ResponseWriter, r *http.Request) {
	if m.mail == nil || !m.mail.Configured() {
		httpx.Error(w, http.StatusServiceUnavailable, "SMTP mailer is not configured.")
		return
	}
	var req emailReq
	if err := httpx.DecodeJSON(w, r, &req, 256<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid email payload.")
		return
	}
	if len(req.To) == 0 || len(req.To) > 200 {
		httpx.Error(w, http.StatusBadRequest, "Provide between 1 and 200 recipients.")
		return
	}
	if strings.TrimSpace(req.Subject) == "" || strings.TrimSpace(req.HTML) == "" {
		httpx.Error(w, http.StatusBadRequest, "Subject and HTML body are required.")
		return
	}

	sent := 0
	failed := make([]string, 0)
	for _, recipient := range req.To {
		if err := m.mail.SendHTML(recipient, req.Subject, req.HTML); err != nil {
			failed = append(failed, recipient)
		} else {
			sent++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"success": len(failed) == 0,
		"sent":    sent,
		"failed":  failed,
	})
}
