package team

import (
	"net/http"
	"sort"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/cache"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
)

type Category struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	SubDomain   string `json:"subDomain,omitempty"`
	Description string `json:"description,omitempty"`
	Order       int    `json:"order"`
}

type Member struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Role         string `json:"role"`
	CategoryID   string `json:"categoryId,omitempty"`
	CategoryName string `json:"categoryName,omitempty"`
	SubDomain    string `json:"subDomain,omitempty"`
	Chapter      string `json:"chapter,omitempty"`
	Order        int    `json:"order,omitempty"`
	Image        string `json:"image,omitempty"`
	LinkedIn     string `json:"linkedin,omitempty"`
	Status       string `json:"status,omitempty"`
}

type Module struct {
	fs          *firestore.Client
	mail        *mailer.Client
	publicCache *cache.TTL[map[string]any]
}

func NewModule(fs *firestore.Client) *Module {
	return &Module{fs: fs, publicCache: cache.NewTTL[map[string]any]()}
}
func (m *Module) Name() string               { return "team" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	// Matches exact existing Firestore collections: teamCategories & teamMembers
	r.V1.Get("/team", m.listPublic)
	r.V1.Get("/team/categories", m.listCategories)
	r.V1.Get("/team/categories/{id}", m.getCategory)
	r.V1.Get("/team/members/{id}", m.getMember)
	r.V1.Get("/team/onboard/{token}", m.getByToken)
	r.V1.Post("/team/onboard", m.completeOnboarding)

	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Post("/team/categories", m.createCategory)
		adm.Put("/team/categories/{id}", m.updateCategory)
		adm.Delete("/team/categories/{id}", m.deleteCategory)
		adm.Get("/team/members", m.listAdminMembers)
		adm.Post("/team/invite", m.inviteMember)
		adm.Post("/team/import", m.bulkImportMembers)
		adm.Put("/team/members/{id}", m.updateMember)
		adm.Delete("/team/{id}", m.deleteMember)
		adm.Post("/team/members/{id}/resend-invite", m.resendInvite)
		adm.Post("/team/members/{id}/edit-link", m.sendEditLink)
		adm.Post("/team/bulk-resend", m.bulkResendInvites)
		adm.Post("/team/bulk-edit-links", m.bulkSendEditLinks)
	})
}

func (m *Module) listPublic(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	chapterFilter := r.URL.Query().Get("chapter")
	cacheKey := "ch:" + chapterFilter
	w.Header().Set("Cache-Control", "public, max-age=60, s-maxage=300")
	if m.publicCache != nil {
		if cached, ok := m.publicCache.Get(cacheKey); ok {
			httpx.JSON(w, http.StatusOK, cached)
			return
		}
	}
	// Fetch without OrderBy so categories missing `order` aren't dropped or errored by Firestore.
	catIt := m.fs.Collection("teamCategories").Documents(ctx)
	defer catIt.Stop()
	cats := make([]Category, 0)
	for {
		doc, err := catIt.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load team categories.")
			return
		}
		d := doc.Data()
		cats = append(cats, Category{
			ID:          doc.Ref.ID,
			Name:        fsutil.Str(d, "name"),
			SubDomain:   fsutil.Str(d, "subDomain"),
			Description: fsutil.Str(d, "description"),
			Order:       fsutil.Int(d, "order"),
		})
	}
	sort.Slice(cats, func(i, j int) bool {
		if cats[i].Order == cats[j].Order {
			return cats[i].Name < cats[j].Name
		}
		return cats[i].Order < cats[j].Order
	})

	memIt := m.fs.Collection("teamMembers").Documents(ctx)
	defer memIt.Stop()
	members := make([]Member, 0)
	for {
		doc, err := memIt.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load team members.")
			return
		}
		d := doc.Data()
		ch := fsutil.DefaultStr(fsutil.Str(d, "chapter"), "3.0")
		if chapterFilter != "" && chapterFilter != "all" && ch != chapterFilter {
			continue
		}
		// Exclude private member email from public roster; include categoryId & chapter for grouping.
		members = append(members, Member{
			ID:           doc.Ref.ID,
			Name:         fsutil.Str(d, "name"),
			Role:         fsutil.Str(d, "role"),
			CategoryID:   fsutil.Str(d, "categoryId"),
			CategoryName: fsutil.Str(d, "categoryName"),
			SubDomain:    fsutil.Str(d, "subDomain"),
			Chapter:      ch,
			Order:        fsutil.Int(d, "order"),
			Image:        fsutil.Str(d, "image"),
			LinkedIn:     fsutil.Str(d, "linkedin"),
			Status:       fsutil.Str(d, "status"),
		})
	}

	payload := map[string]any{
		"categories": cats,
		"members":    members,
	}
	if m.publicCache != nil {
		m.publicCache.Set(cacheKey, payload, 5*time.Minute)
	}
	httpx.JSON(w, http.StatusOK, payload)
}

func (m *Module) deleteMember(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid member ID.")
		return
	}
	if _, err := m.fs.Collection("teamMembers").Doc(id).Delete(r.Context()); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete team member.")
		return
	}
	if m.publicCache != nil {
		m.publicCache.Clear()
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}
