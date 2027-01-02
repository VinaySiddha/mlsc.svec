package jobs

import (
	"net/http"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// Module serves cached job listings from `jobs` and sync metadata from `jobs_meta`.
type Module struct{ fs *firestore.Client }

func NewModule(fs *firestore.Client) *Module { return &Module{fs: fs} }
func (m *Module) Name() string               { return "jobs" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.V1.Get("/jobs", m.list)
}

func (m *Module) list(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	it := m.fs.Collection("jobs").Limit(100).Documents(ctx)
	defer it.Stop()

	items := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load jobs.")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		items = append(items, d)
	}

	var meta map[string]any
	if mDoc, err := m.fs.Collection("jobs_meta").Doc("latest").Get(ctx); err == nil {
		meta = mDoc.Data()
	} else if status.Code(err) != codes.NotFound {
		meta = nil
	}

	httpx.JSON(w, http.StatusOK, map[string]any{
		"jobs": items,
		"meta": meta,
	})
}
