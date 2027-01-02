package middleware

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"cloud.google.com/go/firestore"
	fbauth "firebase.google.com/go/v4/auth"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/golang-jwt/jwt/v5"
)

type ctxKey string

const sessionCtxKey ctxKey = "mlsc_session"

// SessionUser represents an authenticated caller verified via Firebase ID token or session JWT.
type SessionUser struct {
	UID      string
	Email    string
	Username string
	Role     string
	Domain   string
}

// Authenticator supports both existing Next.js HS256 `session` cookies and Firebase Bearer ID tokens.
type Authenticator struct {
	fbAuth    *fbauth.Client
	fs        *firestore.Client
	jwtSecret []byte
}

func NewAuthenticator(fbAuth *fbauth.Client, jwtSecret string) *Authenticator {
	return &Authenticator{
		fbAuth:    fbAuth,
		jwtSecret: []byte(jwtSecret),
	}
}

// WithFirestore enables resolving RBAC roles from `users/{uid}` when a Firebase ID token has no custom role claim.
func (a *Authenticator) WithFirestore(fs *firestore.Client) *Authenticator {
	a.fs = fs
	return a
}

// RequireAuth verifies the caller and attaches SessionUser to the request context.
func (a *Authenticator) RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user, err := a.resolveUser(r)
		if err != nil {
			slog.Warn("auth_rejected", "path", r.URL.Path, "reason", err.Error())
			httpx.Error(w, http.StatusUnauthorized, "Unauthorized: valid session required.")
			return
		}
		ctx := context.WithValue(r.Context(), sessionCtxKey, user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// RequireRole enforces that the authenticated user holds one of the allowed RBAC roles.
func RequireRole(roles ...string) func(http.Handler) http.Handler {
	allowed := make(map[string]struct{}, len(roles))
	for _, r := range roles {
		allowed[r] = struct{}{}
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			user, ok := UserFromContext(r.Context())
			if !ok {
				httpx.Error(w, http.StatusUnauthorized, "Unauthorized.")
				return
			}
			if _, pass := allowed[user.Role]; !pass {
				httpx.Error(w, http.StatusForbidden, "Forbidden: insufficient role permissions.")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// UserFromContext retrieves the verified SessionUser if present.
func UserFromContext(ctx context.Context) (SessionUser, bool) {
	u, ok := ctx.Value(sessionCtxKey).(SessionUser)
	return u, ok
}

func (a *Authenticator) resolveUser(r *http.Request) (SessionUser, error) {
	authHeader := r.Header.Get("Authorization")
	if strings.HasPrefix(authHeader, "Bearer ") {
		raw := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))
		if raw != "" {
			if user, err := a.verifyFirebaseToken(r.Context(), raw); err == nil {
				return user, nil
			}
			if user, err := a.verifySessionJWT(raw); err == nil {
				return user, nil
			}
		}
	}

	if cookie, err := r.Cookie("session"); err == nil && cookie.Value != "" {
		return a.verifySessionJWT(cookie.Value)
	}

	return SessionUser{}, errors.New("missing auth credentials")
}

func (a *Authenticator) verifyFirebaseToken(ctx context.Context, raw string) (SessionUser, error) {
	if a.fbAuth == nil {
		return SessionUser{}, errors.New("firebase auth unavailable")
	}
	tok, err := a.fbAuth.VerifyIDToken(ctx, raw)
	if err != nil {
		return SessionUser{}, err
	}
	email, _ := tok.Claims["email"].(string)
	emailVerified, _ := tok.Claims["email_verified"].(bool)
	name, _ := tok.Claims["name"].(string)
	role, _ := tok.Claims["role"].(string)
	domain, _ := tok.Claims["domain"].(string)

	if role == "" && strings.EqualFold(strings.TrimSpace(email), "vinaysiddha19@gmail.com") && emailVerified {
		role = "super_admin"
	}
	if role == "" && a.fs != nil {
		if doc, err := a.fs.Collection("users").Doc(tok.UID).Get(ctx); err == nil && doc.Exists() {
			d := doc.Data()
			if disabled, _ := d["disabled"].(bool); !disabled {
				if r, ok := d["role"].(string); ok && r != "" {
					role = r
				}
				if dom, ok := d["domain"].(string); ok {
					domain = dom
				}
			}
		}
	}
	if role == "" {
		role = "user"
	}
	return SessionUser{
		UID:      tok.UID,
		Email:    email,
		Username: name,
		Role:     role,
		Domain:   domain,
	}, nil
}

func (a *Authenticator) verifySessionJWT(raw string) (SessionUser, error) {
	if len(a.jwtSecret) == 0 {
		return SessionUser{}, errors.New("jwt secret not configured")
	}
	tok, err := jwt.Parse(raw, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		return a.jwtSecret, nil
	})
	if err != nil || !tok.Valid {
		if err != nil {
			return SessionUser{}, err
		}
		return SessionUser{}, errors.New("invalid session jwt")
	}
	claims, ok := tok.Claims.(jwt.MapClaims)
	if !ok {
		return SessionUser{}, errors.New("invalid claims")
	}
	uid, _ := claims["uid"].(string)
	if uid == "" {
		uid, _ = claims["sub"].(string)
	}
	email, _ := claims["email"].(string)
	username, _ := claims["username"].(string)
	role, _ := claims["role"].(string)
	domain, _ := claims["domain"].(string)
	return SessionUser{
		UID:      uid,
		Email:    email,
		Username: username,
		Role:     role,
		Domain:   domain,
	}, nil
}
