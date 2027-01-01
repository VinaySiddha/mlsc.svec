package home

import (
	"context"
	"net/http"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
)

// Section map enforces an explicit allowlist matching existing Firestore collections.
var sectionCollections = map[string]string{
	"hero":        "home_hero",
	"ambassadors": "home_ambassadors",
	"gallery":     "home_gallery",
	"chapters":    "home_chapters",
}

type Module struct{ fs *firestore.Client }

func NewModule(fs *firestore.Client) *Module { return &Module{fs: fs} }
func (m *Module) Name() string               { return "home" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.V1.Get("/home", m.getAll)

	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Delete("/home/{section}/{id}", m.deleteItem)
	})
}

func (m *Module) getAll(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	payload := make(map[string][]map[string]any, len(sectionCollections))
	for section, col := range sectionCollections {
		items, err := m.fetchCollection(ctx, col)
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load home content.")
			return
		}
		payload[section] = items
	}
	httpx.JSON(w, http.StatusOK, payload)
}

func (m *Module) deleteItem(w http.ResponseWriter, r *http.Request) {
	section := chi.URLParam(r, "section")
	id := chi.URLParam(r, "id")
	col, ok := sectionCollections[section]
	if !ok {
		httpx.Error(w, http.StatusBadRequest, "Invalid home section.")
		return
	}
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid item ID.")
		return
	}
	if _, err := m.fs.Collection(col).Doc(id).Delete(r.Context()); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete item.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) fetchCollection(ctx context.Context, name string) ([]map[string]any, error) {
	it := m.fs.Collection(name).OrderBy("createdAt", firestore.Desc).Documents(ctx)
	defer it.Stop()
	items := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, err
		}
		data := doc.Data()
		data["id"] = doc.Ref.ID
		items = append(items, data)
	}
	return items, nil
}
