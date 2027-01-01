package operations

import (
	"context"
	"net/http"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
)

// Exact allowlist of Operations Center Firestore collections.
var opsCollections = map[string]string{
	"activity":      "systemLogs",
	"bugs":          "bugReports",
	"moderation":    "communityReports",
	"contributors":  "contributions",
	"pull-requests": "pullRequests",
	"contacts":      "contactMessages",
	"services":      "serviceRequests",
}

type Module struct {
	fs           *firestore.Client
	mail         *mailer.Client
	aiConfigured bool
}

func NewModule(fs *firestore.Client) *Module { return &Module{fs: fs} }
func (m *Module) Name() string               { return "operations" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	// Public intake & status endpoints matching Next.js public forms
	r.V1.Get("/operations/health", m.healthCheck)
	r.V1.Post("/operations/logs", m.createLog)
	r.V1.Post("/operations/contact", m.submitPublic("contactMessages"))
	r.V1.Post("/operations/bugs", m.submitPublic("bugReports"))
	r.V1.Post("/operations/bugs/{id}/upvote", m.toggleBugUpvote)
	r.V1.Post("/operations/bugs/{id}/comments", m.addBugComment)
	r.V1.Post("/operations/bugs/{id}/reopen", m.reopenBug)
	r.V1.Post("/operations/contributors", m.submitContributor)
	r.V1.Post("/operations/contributors/{id}/resubmit", m.resubmitContributor)
	r.V1.Post("/operations/pull-requests", m.submitPR)
	r.V1.Post("/operations/services", m.submitService)

	// Admin Operations Center
	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Get("/operations/logs", m.listUnifiedLogs)
		adm.Get("/operations/{feed}", m.listFeed)
		adm.Patch("/operations/{feed}/{id}/status", m.updateStatus)
		adm.Post("/operations/contributors/{id}/approve", m.approveContributor)
		adm.Post("/operations/contributors/{id}/request-details", m.requestContributorDetails)
		adm.Post("/operations/pull-requests/{id}/merge", m.mergePR)
		adm.Post("/operations/services/{id}/execute", m.executeService)
	})
}

func (m *Module) listFeed(w http.ResponseWriter, r *http.Request) {
	feed := chi.URLParam(r, "feed")
	col, ok := opsCollections[feed]
	if !ok {
		httpx.Error(w, http.StatusBadRequest, "Invalid operations feed.")
		return
	}
	items, err := m.fetchFeed(r.Context(), col, 150)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load operations feed.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"feed": feed, "items": items})
}

type statusReq struct {
	Status string `json:"status"`
}

func (m *Module) updateStatus(w http.ResponseWriter, r *http.Request) {
	feed := chi.URLParam(r, "feed")
	id := chi.URLParam(r, "id")
	col, ok := opsCollections[feed]
	if !ok {
		httpx.Error(w, http.StatusBadRequest, "Invalid operations feed.")
		return
	}
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid item ID.")
		return
	}
	var req statusReq
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil || req.Status == "" {
		httpx.Error(w, http.StatusBadRequest, "Status is required.")
		return
	}
	if _, err := m.fs.Collection(col).Doc(id).Update(r.Context(), []firestore.Update{
		{Path: "status", Value: req.Status},
		{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update item status.")
		return
	}
	if feed == "bugs" && req.Status == "resolved" && m.mail != nil && m.mail.Configured() {
		if doc, gErr := m.fs.Collection(col).Doc(id).Get(r.Context()); gErr == nil {
			d := doc.Data()
			if email, _ := d["userEmail"].(string); email != "" {
				name, _ := d["userName"].(string)
				title, _ := d["title"].(string)
				go func() {
					subj, body := mailer.BugReportEmail(name, id, title, true)
					_ = m.mail.SendHTML(email, subj, body)
				}()
			}
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) submitPublic(col string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
			httpx.Error(w, http.StatusBadRequest, "Invalid JSON payload.")
			return
		}
		// Never let clients overwrite server-managed fields
		body["status"] = "open"
		body["createdAt"] = time.Now().UTC().Format(time.RFC3339)

		ref, _, err := m.fs.Collection(col).Add(r.Context(), body)
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to submit record.")
			return
		}
		if col == "bugReports" && m.mail != nil && m.mail.Configured() {
			if email, _ := body["userEmail"].(string); email != "" {
				name, _ := body["userName"].(string)
				title, _ := body["title"].(string)
				ticketID := ref.ID
				go func() {
					subj, htmlBody := mailer.BugReportEmail(name, ticketID, title, false)
					_ = m.mail.SendHTML(email, subj, htmlBody)
				}()
			}
		}
		httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": ref.ID})
	}
}

func (m *Module) fetchFeed(ctx context.Context, col string, limit int) ([]map[string]any, error) {
	it := m.fs.Collection(col).Limit(limit).Documents(ctx)
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, err
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		out = append(out, d)
	}
	return out, nil
}
