package users

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

const protectedSuperAdminEmail = "vinaysiddha19@gmail.com"

type User struct {
	UID            string   `json:"uid"`
	DisplayName    string   `json:"displayName"`
	Email          string   `json:"email"`
	Username       string   `json:"username"`
	PhotoURL       string   `json:"photoURL,omitempty"`
	Role           string   `json:"role"`
	Domain         string   `json:"domain,omitempty"`
	Phone          string   `json:"phone,omitempty"`
	RollNo         string   `json:"rollNo,omitempty"`
	Branch         string   `json:"branch,omitempty"`
	YearOfStudy    string   `json:"yearOfStudy,omitempty"`
	GraduationYear string   `json:"graduationYear,omitempty"`
	Bio            string   `json:"bio,omitempty"`
	Tagline        string   `json:"tagline,omitempty"`
	Location       string   `json:"location,omitempty"`
	Skills         []string `json:"skills,omitempty"`
	Interests      []string `json:"interests,omitempty"`
	Disabled       bool     `json:"disabled"`
	CreatedAt      string   `json:"createdAt"`
}

type UpdateRoleRequest struct {
	Role   string `json:"role"`
	Domain string `json:"domain,omitempty"`
}

type UpdateStatusRequest struct {
	Disabled bool `json:"disabled"`
}

type Module struct {
	fs   *firestore.Client
	mail *mailer.Client
}

func (m *Module) WithMailer(mail *mailer.Client) *Module {
	m.mail = mail
	return m
}

func NewModule(fs *firestore.Client) *Module { return &Module{fs: fs} }
func (m *Module) Name() string               { return "users" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.EventManagers...))
		adm.Get("/command-palette", m.commandPalette)
		adm.Get("/users/profile", m.adminUserProfile)
	})
	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Get("/users", m.list)
		adm.Get("/users/{id}", m.get)
		adm.Patch("/users/{id}/role", m.updateRole)
		adm.Patch("/users/{id}/status", m.updateStatus)
	})
}

func (m *Module) list(w http.ResponseWriter, r *http.Request) {
	it := m.fs.Collection("users").OrderBy("createdAt", firestore.Desc).Documents(r.Context())
	defer it.Stop()
	out := make([]User, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to list users.")
			return
		}
		out = append(out, mapUser(doc.Ref.ID, doc.Data()))
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"users": out})
}

func (m *Module) get(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid user ID.")
		return
	}
	doc, err := m.fs.Collection("users").Doc(id).Get(r.Context())
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "User not found.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to load user.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"user": mapUser(doc.Ref.ID, doc.Data())})
}

func (m *Module) updateRole(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid user ID.")
		return
	}
	var req UpdateRoleRequest
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil || req.Role == "" {
		httpx.Error(w, http.StatusBadRequest, "Invalid role payload.")
		return
	}
	if protected, err := m.isProtected(r.Context(), id); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to check user.")
		return
	} else if protected {
		httpx.Error(w, http.StatusForbidden, "This Super Admin account cannot be modified.")
		return
	}

	var domainVal any = nil
	if req.Role == roles.Panel && req.Domain != "" {
		domainVal = req.Domain
	}
	_, err := m.fs.Collection("users").Doc(id).Update(r.Context(), []firestore.Update{
		{Path: "role", Value: req.Role},
		{Path: "domain", Value: domainVal},
		{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update role.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		if uDoc, gErr := m.fs.Collection("users").Doc(id).Get(r.Context()); gErr == nil {
			d := uDoc.Data()
			if email := fsutil.Str(d, "email"); email != "" {
				name := fsutil.Str(d, "displayName")
				newRole := req.Role
				dom := req.Domain
				go func() {
					subj, body := mailer.RoleUpdatedEmail(name, newRole, dom)
					_ = m.mail.SendHTML(email, subj, body)
				}()
			}
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) updateStatus(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid user ID.")
		return
	}
	var req UpdateStatusRequest
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid status payload.")
		return
	}
	if protected, err := m.isProtected(r.Context(), id); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to check user.")
		return
	} else if protected {
		httpx.Error(w, http.StatusForbidden, "This Super Admin account cannot be disabled.")
		return
	}

	_, err := m.fs.Collection("users").Doc(id).Update(r.Context(), []firestore.Update{
		{Path: "disabled", Value: req.Disabled},
		{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update user status.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) isProtected(ctx context.Context, id string) (bool, error) {
	doc, err := m.fs.Collection("users").Doc(id).Get(ctx)
	if err != nil {
		return false, fmt.Errorf("lookup user %s: %w", id, err)
	}
	return fsutil.Str(doc.Data(), "email") == protectedSuperAdminEmail, nil
}

func mapUser(id string, d map[string]any) User {
	return User{
		UID:            id,
		DisplayName:    fsutil.Str(d, "displayName"),
		Email:          fsutil.Str(d, "email"),
		Username:       fsutil.Str(d, "username"),
		PhotoURL:       fsutil.Str(d, "photoURL"),
		Role:           fsutil.DefaultStr(fsutil.Str(d, "role"), roles.User),
		Domain:         fsutil.Str(d, "domain"),
		Phone:          fsutil.Str(d, "phone"),
		RollNo:         fsutil.Str(d, "rollNo"),
		Branch:         fsutil.Str(d, "branch"),
		YearOfStudy:    fsutil.Str(d, "yearOfStudy"),
		GraduationYear: fsutil.Str(d, "graduationYear"),
		Bio:            fsutil.Str(d, "bio"),
		Tagline:        fsutil.Str(d, "tagline"),
		Location:       fsutil.Str(d, "location"),
		Skills:         fsutil.StrSlice(d, "skills"),
		Interests:      fsutil.StrSlice(d, "interests"),
		Disabled:       fsutil.Bool(d, "disabled"),
		CreatedAt:      fsutil.ISO(d, "createdAt"),
	}
}
