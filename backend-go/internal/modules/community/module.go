package community

import (
	"net/http"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
)

// Module serves community discussion posts stored in `communityPosts`.
type Module struct{ fs *firestore.Client }

func NewModule(fs *firestore.Client) *Module { return &Module{fs: fs} }
func (m *Module) Name() string               { return "community" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.V1.Get("/community/posts", m.listPosts)

	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.ContentManagers...))
		adm.Delete("/community/posts/{id}", m.deletePost)
	})
}

func (m *Module) listPosts(w http.ResponseWriter, r *http.Request) {
	it := m.fs.Collection("communityPosts").OrderBy("createdAt", firestore.Desc).Limit(50).Documents(r.Context())
	defer it.Stop()

	posts := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load community posts.")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		posts = append(posts, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"posts": posts})
}

func (m *Module) deletePost(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid post ID.")
		return
	}
	if _, err := m.fs.Collection("communityPosts").Doc(id).Delete(r.Context()); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete post.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}
