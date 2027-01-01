package health

import (
	"context"
	"net/http"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"google.golang.org/api/iterator"
)

type Module struct {
	fs *firestore.Client
}

func NewModule(fs *firestore.Client) *Module {
	return &Module{fs: fs}
}

func (m *Module) Name() string { return "health" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	h := NewHandler(m.fs)
	r.Root.Get("/healthz", h.Live)
	r.Root.Get("/readyz", h.Ready)
}

type Handler struct {
	fs *firestore.Client
}

func NewHandler(fs *firestore.Client) *Handler {
	return &Handler{fs: fs}
}

func (h *Handler) Live(w http.ResponseWriter, _ *http.Request) {
	httpx.JSON(w, http.StatusOK, map[string]any{
		"status":  "ok",
		"service": "mlsc-backend-go",
		"time":    time.Now().UTC().Format(time.RFC3339),
	})
}

func (h *Handler) Ready(w http.ResponseWriter, r *http.Request) {
	if h.fs == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "firestore client unavailable")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()

	it := h.fs.Collection("events").Limit(1).Documents(ctx)
	defer it.Stop()
	_, err := it.Next()
	if err != nil && err != iterator.Done {
		httpx.Error(w, http.StatusServiceUnavailable, "firestore connectivity check failed")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]string{
		"status":    "ready",
		"firestore": "connected",
	})
}
