package settings

import (
	"context"
	"net/http"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// Module serves global chapter settings, hiring gate, deadlines, payment gateway config, and panels.
// Exact Firestore collections: `settings` (docs: global, hiring, etc.) & `panels`.
type Module struct{ fs *firestore.Client }

func NewModule(fs *firestore.Client) *Module { return &Module{fs: fs} }
func (m *Module) Name() string               { return "settings" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	// Public read-only status (used by /apply, /events, public header)
	r.V1.Get("/settings/public", m.getPublic)

	// Admin routes
	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Get("/settings", m.getGlobal)
		adm.Patch("/settings/chapter", m.updateChapter)
		adm.Patch("/settings/active-chapter", m.setActiveChapter)
		adm.Get("/panels", m.listPanels)
	})
}

func (m *Module) getPublic(w http.ResponseWriter, r *http.Request) {
	data, err := m.readDoc(r, "global")
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load settings.")
		return
	}
	if data == nil {
		data = defaultGlobalSettings()
	}
	counts := m.getChapterCounts(r.Context())
	httpx.JSON(w, http.StatusOK, map[string]any{"settings": data, "chapterCounts": counts})
}

func (m *Module) getGlobal(w http.ResponseWriter, r *http.Request) {
	data, err := m.readDoc(r, "global")
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load global settings.")
		return
	}
	if data == nil {
		data = defaultGlobalSettings()
	}
	counts := m.getChapterCounts(r.Context())
	httpx.JSON(w, http.StatusOK, map[string]any{"settings": data, "chapterCounts": counts})
}

type updateChapterReq struct {
	Chapter           string `json:"chapter"`
	IsHiringOpen      *bool  `json:"isHiringOpen,omitempty"`
	IsTeamVisible     *bool  `json:"isTeamVisible,omitempty"`
	RegistrationLimit *int   `json:"registrationLimit,omitempty"`
}

func (m *Module) updateChapter(w http.ResponseWriter, r *http.Request) {
	var req updateChapterReq
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil || req.Chapter == "" {
		httpx.Error(w, http.StatusBadRequest, "Valid chapter is required.")
		return
	}
	chMap := map[string]any{}
	if req.IsHiringOpen != nil {
		chMap["isHiringOpen"] = *req.IsHiringOpen
	}
	if req.IsTeamVisible != nil {
		chMap["isTeamVisible"] = *req.IsTeamVisible
	}
	if req.RegistrationLimit != nil {
		chMap["registrationLimit"] = *req.RegistrationLimit
	}
	payload := map[string]any{
		"updatedAt": time.Now().UTC().Format(time.RFC3339),
		"chapters": map[string]any{
			req.Chapter: chMap,
		},
	}
	if _, err := m.fs.Collection("settings").Doc("global").Set(r.Context(), payload, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update chapter settings.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) getChapterCounts(ctx context.Context) map[string]int {
	counts := map[string]int{}
	it := m.fs.Collection("applications").Documents(ctx)
	defer it.Stop()
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			break
		}
		d := doc.Data()
		if fsutil.Bool(d, "isArchived") {
			continue
		}
		ch := fsutil.DefaultStr(fsutil.Str(d, "chapter"), "3.0")
		counts[ch]++
	}
	return counts
}

type activeChapterReq struct {
	Chapter string `json:"chapter"`
}

func (m *Module) setActiveChapter(w http.ResponseWriter, r *http.Request) {
	var req activeChapterReq
	if err := httpx.DecodeJSON(w, r, &req, 1024); err != nil || req.Chapter == "" {
		httpx.Error(w, http.StatusBadRequest, "Chapter is required.")
		return
	}
	if _, err := m.fs.Collection("settings").Doc("global").Set(r.Context(), map[string]any{
		"activeChapter": req.Chapter,
		"updatedAt":     time.Now().UTC().Format(time.RFC3339),
	}, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to set active chapter.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) listPanels(w http.ResponseWriter, r *http.Request) {
	it := m.fs.Collection("panels").Documents(r.Context())
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load panels.")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		out = append(out, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"panels": out})
}

func (m *Module) readDoc(r *http.Request, id string) (map[string]any, error) {
	doc, err := m.fs.Collection("settings").Doc(id).Get(r.Context())
	if err != nil {
		if status.Code(err) == codes.NotFound {
			return nil, nil
		}
		return nil, err
	}
	return doc.Data(), nil
}

func defaultGlobalSettings() map[string]any {
	return map[string]any{
		"activeChapter": "4.0",
		"chapters": map[string]any{
			"3.0": map[string]any{"isHiringOpen": false, "isTeamVisible": true, "registrationLimit": 0},
			"4.0": map[string]any{"isHiringOpen": false, "isTeamVisible": true, "registrationLimit": 0},
		},
	}
}
