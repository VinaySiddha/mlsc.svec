package profile

import (
	"net/http"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/go-chi/chi/v5"
)

type Handler struct {
	repo *Repository
}

func NewHandler(repo *Repository) *Handler {
	return &Handler{repo: repo}
}

func (h *Handler) GetMyActivity(w http.ResponseWriter, r *http.Request) {
	user, ok := middleware.UserFromContext(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "Unauthorized.")
		return
	}
	act, err := h.repo.GetEventActivity(r.Context(), user.UID, user.Email)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load activity.")
		return
	}
	httpx.JSON(w, http.StatusOK, act)
}

func (h *Handler) GetPublicProfile(w http.ResponseWriter, r *http.Request) {
	username := chi.URLParam(r, "username")
	prof, email, err := h.repo.GetPublicByUsername(r.Context(), username)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load profile.")
		return
	}
	if prof == nil {
		httpx.Error(w, http.StatusNotFound, "Profile not found.")
		return
	}
	act, err := h.repo.GetEventActivity(r.Context(), prof.UID, email)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load event activity.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"profile":  prof,
		"activity": act,
	})
}
