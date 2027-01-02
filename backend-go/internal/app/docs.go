package app

import (
	"encoding/json"
	"net/http"
	"os"
	"regexp"
	"sort"
	"strings"

	"github.com/go-chi/chi/v5"
)

var pathParamRe = regexp.MustCompile(`\{([^}]+)\}`)

// registerDocs mounts FastAPI-style interactive Swagger UI at /docs and live OpenAPI JSON at /openapi.json.
// Automatically enabled in non-production environments, or in production when ENABLE_DOCS=true.
func registerDocs(r *chi.Mux, env string) {
	if env == "production" && !strings.EqualFold(os.Getenv("ENABLE_DOCS"), "true") {
		return
	}

	spec := buildOpenAPISpec(r)
	specBytes, _ := json.MarshalIndent(spec, "", "  ")

	r.Get("/openapi.json", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(specBytes)
	})

	r.Get("/docs", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(swaggerUIHTML))
	})
}

func buildOpenAPISpec(r *chi.Mux) map[string]any {
	paths := map[string]map[string]any{}

	_ = chi.Walk(r, func(method, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
		cleanRoute := strings.TrimSuffix(route, "/*")
		if cleanRoute == "" {
			cleanRoute = "/"
		}
		if cleanRoute == "/docs" || cleanRoute == "/openapi.json" {
			return nil
		}
		m := strings.ToLower(method)
		if m != "get" && m != "post" && m != "put" && m != "patch" && m != "delete" {
			return nil
		}

		if paths[cleanRoute] == nil {
			paths[cleanRoute] = map[string]any{}
		}

		tag := inferTag(cleanRoute)
		op := map[string]any{
			"tags":      []string{tag},
			"summary":   strings.ToUpper(m) + " " + cleanRoute,
			"responses": map[string]any{"200": map[string]string{"description": "OK"}},
		}

		if matches := pathParamRe.FindAllStringSubmatch(cleanRoute, -1); len(matches) > 0 {
			params := make([]map[string]any, 0, len(matches))
			for _, match := range matches {
				params = append(params, map[string]any{
					"name":     match[1],
					"in":       "path",
					"required": true,
					"schema":   map[string]string{"type": "string"},
				})
			}
			op["parameters"] = params
		}

		if strings.HasPrefix(cleanRoute, "/v1/admin") || cleanRoute == "/v1/auth/me" || cleanRoute == "/v1/profile/me/activity" || cleanRoute == "/v1/ats/attempts/me" || cleanRoute == "/v1/ai/ats-analyze" {
			op["security"] = []map[string][]string{{"bearerAuth": {}}}
		}

		paths[cleanRoute][m] = op
		return nil
	})

	// Sort keys deterministically for clean JSON output
	sortedPaths := map[string]map[string]any{}
	keys := make([]string, 0, len(paths))
	for k := range paths {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		sortedPaths[k] = paths[k]
	}

	return map[string]any{
		"openapi": "3.0.3",
		"info": map[string]any{
			"title":       "MLSC SVEC Go API",
			"version":     "1.0.0",
			"description": "Auto-generated OpenAPI explorer for all registered MLSC SVEC Go endpoints.",
		},
		"components": map[string]any{
			"securitySchemes": map[string]any{
				"bearerAuth": map[string]any{
					"type":         "http",
					"scheme":       "bearer",
					"bearerFormat": "JWT",
					"description":  "Paste your session JWT (from POST /v1/auth/admin-google) or Firebase ID Token.",
				},
			},
		},
		"paths": sortedPaths,
	}
}

func inferTag(route string) string {
	trimmed := strings.TrimPrefix(route, "/v1/")
	trimmed = strings.TrimPrefix(trimmed, "admin/")
	parts := strings.Split(strings.Trim(trimmed, "/"), "/")
	if len(parts) == 0 || parts[0] == "" {
		return "root"
	}
	return parts[0]
}

const swaggerUIHTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MLSC SVEC Go API — Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #fafafa; }
    .topbar { background: #0f172a !important; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      SwaggerUIBundle({
        url: '/openapi.json',
        dom_id: '#swagger-ui',
        persistAuthorization: true,
        docExpansion: 'list',
        filter: true
      });
    };
  </script>
</body>
</html>`
