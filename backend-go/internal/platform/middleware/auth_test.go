package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/golang-jwt/jwt/v5"
)

func signTestJWT(t *testing.T, secret, role string) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"uid":      "u-123",
		"email":    "admin@mlsc.svec",
		"username": "Admin",
		"role":     role,
		"exp":      time.Now().Add(time.Hour).Unix(),
	})
	s, err := tok.SignedString([]byte(secret))
	if err != nil {
		t.Fatalf("sign jwt: %v", err)
	}
	return s
}

func TestRequireAuthAndRole(t *testing.T) {
	const secret = "unit-test-secret-32-chars-minimum!!"
	authMW := NewAuthenticator(nil, secret)

	protected := authMW.RequireAuth(
		RequireRole(roles.EventManagers...)(
			http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(http.StatusOK)
			}),
		),
	)

	// 1. Unauthenticated -> 401
	rec := httptest.NewRecorder()
	protected.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/v1/admin/events", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 unauthenticated, got %d", rec.Code)
	}

	// 2. Wrong role (panel) -> 403
	req := httptest.NewRequest(http.MethodGet, "/v1/admin/events", nil)
	req.AddCookie(&http.Cookie{Name: "session", Value: signTestJWT(t, secret, roles.Panel)})
	rec = httptest.NewRecorder()
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for panel role, got %d", rec.Code)
	}

	// 3. Allowed role (event_admin) via cookie -> 200
	req = httptest.NewRequest(http.MethodGet, "/v1/admin/events", nil)
	req.AddCookie(&http.Cookie{Name: "session", Value: signTestJWT(t, secret, roles.EventAdmin)})
	rec = httptest.NewRecorder()
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for event_admin cookie, got %d", rec.Code)
	}

	// 4. Allowed role (super_admin) via Bearer header -> 200
	req = httptest.NewRequest(http.MethodGet, "/v1/admin/events", nil)
	req.Header.Set("Authorization", "Bearer "+signTestJWT(t, secret, roles.SuperAdmin))
	rec = httptest.NewRecorder()
	protected.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for super_admin bearer, got %d", rec.Code)
	}
}
