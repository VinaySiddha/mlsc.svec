package auth

import (
	"net/http"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	fbauth "firebase.google.com/go/v4/auth"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/golang-jwt/jwt/v5"
)

var adminEligibleRoles = map[string]struct{}{
	roles.SuperAdmin:         {},
	roles.Admin:              {},
	roles.EventAdmin:         {},
	roles.CommunityModerator: {},
	roles.CommonPanel:        {},
	roles.Panel:              {},
	roles.ViewOnly:           {},
}

// Module handles Google ID-token login cookie issuance, logout, and session inspection.
type Module struct {
	fbAuth    *fbauth.Client
	fs        *firestore.Client
	mail      *mailer.Client
	jwtSecret []byte
	isProd    bool
}

func (m *Module) WithMailer(mail *mailer.Client) *Module {
	m.mail = mail
	return m
}

func NewModule(fbAuth *fbauth.Client, fs *firestore.Client, jwtSecret string, env string) *Module {
	return &Module{
		fbAuth:    fbAuth,
		fs:        fs,
		jwtSecret: []byte(jwtSecret),
		isProd:    env == "production",
	}
}

func (m *Module) Name() string { return "auth" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.V1.Post("/auth/admin-google", m.adminGoogleLogin)
	r.V1.Post("/auth/logout", m.logout)
	r.Auth.Get("/auth/me", m.me)
}

type googleLoginReq struct {
	IDToken string `json:"idToken"`
}

func (m *Module) adminGoogleLogin(w http.ResponseWriter, r *http.Request) {
	if len(m.jwtSecret) == 0 {
		httpx.Error(w, http.StatusInternalServerError, "JWT_SECRET is not configured.")
		return
	}
	if m.fbAuth == nil || m.fs == nil {
		httpx.Error(w, http.StatusServiceUnavailable, "Firebase authentication is unavailable.")
		return
	}

	var req googleLoginReq
	if err := httpx.DecodeJSON(w, r, &req, 16<<10); err != nil || strings.TrimSpace(req.IDToken) == "" {
		httpx.Error(w, http.StatusBadRequest, "Firebase ID token is required.")
		return
	}

	decoded, err := m.fbAuth.VerifyIDToken(r.Context(), req.IDToken)
	if err != nil {
		httpx.Error(w, http.StatusUnauthorized, "Invalid or expired Firebase ID token.")
		return
	}

	email, _ := decoded.Claims["email"].(string)
	emailVerified, _ := decoded.Claims["email_verified"].(bool)
	name, _ := decoded.Claims["name"].(string)
	isPrimarySuperAdmin := strings.EqualFold(strings.TrimSpace(email), "vinaysiddha19@gmail.com") && emailVerified

	var d map[string]any
	userRole := ""
	userDoc, err := m.fs.Collection("users").Doc(decoded.UID).Get(r.Context())
	if err != nil {
		if !isPrimarySuperAdmin {
			httpx.Error(w, http.StatusForbidden, "Your account is not registered in the system.")
			return
		}
		// Auto-provision verified primary Super Admin doc if missing.
		if name == "" {
			name = "Vinay Siddha"
		}
		d = map[string]any{
			"displayName": name,
			"email":       email,
			"role":        roles.SuperAdmin,
			"disabled":    false,
			"createdAt":   time.Now().UTC().Format(time.RFC3339),
		}
		_, _ = m.fs.Collection("users").Doc(decoded.UID).Set(r.Context(), d, firestore.MergeAll)
		userRole = roles.SuperAdmin
	} else {
		d = userDoc.Data()
		if fsutil.Bool(d, "disabled") && !isPrimarySuperAdmin {
			httpx.Error(w, http.StatusForbidden, "This account has been disabled.")
			return
		}
		userRole = fsutil.Str(d, "role")
		if isPrimarySuperAdmin && userRole != roles.SuperAdmin {
			userRole = roles.SuperAdmin
			_, _ = m.fs.Collection("users").Doc(decoded.UID).Set(r.Context(), map[string]any{
				"role":     roles.SuperAdmin,
				"disabled": false,
			}, firestore.MergeAll)
		}
	}

	if _, ok := adminEligibleRoles[userRole]; !ok {
		httpx.Error(w, http.StatusForbidden, "Access denied. Admin privileges required.")
		return
	}

	if name == "" {
		name = fsutil.DefaultStr(fsutil.Str(d, "displayName"), "Admin")
	}

	claims := jwt.MapClaims{
		"uid":      decoded.UID,
		"role":     userRole,
		"username": name,
		"email":    email,
		"domain":   fsutil.Str(d, "domain"),
		"iat":      time.Now().Unix(),
		"exp":      time.Now().Add(24 * time.Hour).Unix(),
	}
	token, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(m.jwtSecret)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to issue session token.")
		return
	}

	sameSite := http.SameSiteLaxMode
	if m.isProd {
		sameSite = http.SameSiteNoneMode
	}

	http.SetCookie(w, &http.Cookie{
		Name:     "session",
		Value:    token,
		Path:     "/",
		MaxAge:   86400,
		HttpOnly: true,
		Secure:   m.isProd,
		SameSite: sameSite,
	})

	if m.mail != nil && m.mail.Configured() && email != "" {
		loginTime := time.Now().UTC().Format("02 Jan 2006 15:04 UTC")
		clientIP := r.Header.Get("X-Forwarded-For")
		go func(to, nm, rl, ts, ip string) {
			subj, body := mailer.AdminLoginAlertEmail(nm, to, rl, ts, ip)
			_ = m.mail.SendHTML(to, subj, body)
		}(email, name, userRole, loginTime, clientIP)
	}

	httpx.JSON(w, http.StatusOK, map[string]any{
		"success":  true,
		"token":    token,
		"role":     userRole,
		"username": name,
		"email":    email,
	})
}

func (m *Module) logout(w http.ResponseWriter, _ *http.Request) {
	sameSite := http.SameSiteLaxMode
	if m.isProd {
		sameSite = http.SameSiteNoneMode
	}
	http.SetCookie(w, &http.Cookie{
		Name:     "session",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   m.isProd,
		SameSite: sameSite,
	})
	httpx.JSON(w, http.StatusOK, map[string]bool{"success": true})
}

func (m *Module) me(w http.ResponseWriter, r *http.Request) {
	u, ok := middleware.UserFromContext(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "Unauthorized.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"uid":      u.UID,
		"email":    u.Email,
		"username": u.Username,
		"role":     u.Role,
		"domain":   u.Domain,
	})
}
