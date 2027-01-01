package quizzes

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

// Module covers `daily_quizzes` and `quiz_leaderboard`.
type Module struct{ fs *firestore.Client }

func NewModule(fs *firestore.Client) *Module { return &Module{fs: fs} }
func (m *Module) Name() string               { return "quizzes" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.V1.Get("/quizzes/daily", m.listDaily)
	r.V1.Get("/quizzes/leaderboard", m.leaderboard)

	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Delete("/quizzes/{id}", m.deleteQuiz)
	})
}

func (m *Module) listDaily(w http.ResponseWriter, r *http.Request) {
	m.listCollection(w, r, "daily_quizzes", "quizzes", 30)
}

func (m *Module) leaderboard(w http.ResponseWriter, r *http.Request) {
	m.listCollection(w, r, "quiz_leaderboard", "leaderboard", 50)
}

func (m *Module) deleteQuiz(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid quiz ID.")
		return
	}
	if _, err := m.fs.Collection("daily_quizzes").Doc(id).Delete(r.Context()); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete quiz.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) listCollection(w http.ResponseWriter, r *http.Request, col, key string, limit int) {
	it := m.fs.Collection(col).Limit(limit).Documents(r.Context())
	defer it.Stop()
	items := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load "+key+".")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		items = append(items, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{key: items})
}
