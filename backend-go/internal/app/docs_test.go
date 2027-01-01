package app

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/config"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
)

type stubMod struct{}

func (stubMod) Name() string { return "stub" }
func (stubMod) RegisterRoutes(r Routers, _ *middleware.Authenticator) {
	r.V1.Get("/events/{id}", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) })
	r.Admin.Delete("/events/{id}", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) })
}

func TestDocsAndOpenAPIEndpoints(t *testing.T) {
	cfg := config.Config{Env: "development"}
	authMW := middleware.NewAuthenticator(nil, "test-secret")
	h := NewRouter(cfg, authMW, []Module{stubMod{}})

	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/openapi.json", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /openapi.json = %d, want 200", rec.Code)
	}
	var spec map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &spec); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	paths, _ := spec["paths"].(map[string]any)
	if _, ok := paths["/v1/events/{id}"]; !ok {
		t.Fatalf("missing /v1/events/{id} in spec")
	}
	if _, ok := paths["/v1/admin/events/{id}"]; !ok {
		t.Fatalf("missing /v1/admin/events/{id} in spec")
	}

	docsRec := httptest.NewRecorder()
	h.ServeHTTP(docsRec, httptest.NewRequest(http.MethodGet, "/docs", nil))
	if docsRec.Code != http.StatusOK || !strings.Contains(docsRec.Body.String(), "SwaggerUIBundle") {
		t.Fatalf("GET /docs did not return Swagger UI HTML")
	}
}
