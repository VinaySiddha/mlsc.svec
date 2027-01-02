package applications

import (
	"context"
	"net/http"
	"strings"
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
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

type Application struct {
	ID                 string `json:"id"`
	Name               string `json:"name"`
	Email              string `json:"email"`
	RollNo             string `json:"rollNo"`
	Branch             string `json:"branch"`
	YearOfStudy        string `json:"yearOfStudy"`
	TechnicalDomain    string `json:"technicalDomain"`
	NonTechnicalDomain string `json:"nonTechnicalDomain,omitempty"`
	Status             string `json:"status"`
	Chapter            string `json:"chapter"`
	InterviewAttended  bool   `json:"interviewAttended"`
	IsRecommended      bool   `json:"isRecommended"`
	IsManualSelected   bool   `json:"isManualSelected"`
	SubmittedAt        string `json:"submittedAt"`
}

type StatusUpdateRequest struct {
	Status string `json:"status"`
}

type AttendanceUpdateRequest struct {
	Attended bool `json:"attended"`
}

type Module struct {
	fs           *firestore.Client
	mail         *mailer.Client
	enabledCache *cache.TTL[bool]
	listCache    *cache.TTL[[]map[string]any]
}

func (m *Module) WithMailer(mail *mailer.Client) *Module {
	m.mail = mail
	return m
}

func NewModule(fs *firestore.Client) *Module {
	return &Module{
		fs:           fs,
		enabledCache: cache.NewTTL[bool](),
		listCache:    cache.NewTTL[[]map[string]any](),
	}
}
func (m *Module) Name() string { return "applications" }

func (m *Module) isLoadingEnabled(ctx context.Context) bool {
	if cached, ok := m.enabledCache.Get("enabled"); ok {
		return cached
	}
	enabled := false
	if doc, err := m.fs.Collection("settings").Doc("global").Get(ctx); err == nil && doc.Exists() {
		if v, ok := doc.Data()["applicationsEnabled"].(bool); ok {
			enabled = v
		}
	}
	m.enabledCache.Set("enabled", enabled, 30*time.Second)
	return enabled
}

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	// Public intake & status tracking
	r.V1.Post("/applications", m.submitPublic)
	r.V1.Post("/applications/internal", m.internalRegister)
	r.V1.Get("/applications/track/{id}", m.trackPublic)
	r.V1.Get("/applications/hiring-status", m.hiringStatus)
	r.V1.Get("/applications/deadline", m.getDeadline)

	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.ApplicationView...))
		adm.Get("/applications", m.list)
		adm.Get("/applications/analytics", m.analytics)
		adm.Get("/applications/interview-analytics", m.interviewAnalytics)
		adm.Get("/applications/hired", m.hiredList)
		adm.Get("/applications/panels", m.listPanels)
		adm.Get("/applications/{id}", m.get)
	})
	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.ApplicationWrite...))
		adm.Patch("/applications/deadline", m.setDeadline)
		adm.Patch("/applications/hiring-status", m.toggleHiringStatus)
		adm.Post("/applications/sync-reviewed", m.syncReviewed)
		adm.Post("/applications/bulk-status", m.bulkUpdateStatus)
		adm.Post("/applications/bulk-ids", m.bulkUpdateByIDs)
		adm.Post("/applications/bulk-csv", m.bulkUpdateFromCSV)
		adm.Post("/applications/finalize", m.finalizeCycle)
		adm.Post("/applications/clean-chapter", m.cleanChapter)
		adm.Patch("/applications/{id}", m.updateDetails)
		adm.Delete("/applications/{id}", m.deleteApplication)
		adm.Patch("/applications/{id}/status", m.updateStatus)
		adm.Patch("/applications/{id}/attendance", m.updateAttendance)
		adm.Patch("/applications/{id}/recommend", m.toggleRecommendation)
		adm.Post("/applications/{id}/review", m.saveReview)
	})
}

func (m *Module) list(w http.ResponseWriter, r *http.Request) {
	if r.URL.Query().Get("force") != "true" && !m.isLoadingEnabled(r.Context()) {
		httpx.JSON(w, http.StatusOK, map[string]any{
			"applications": []map[string]any{},
			"disabled":     true,
		})
		return
	}
	chapter := r.URL.Query().Get("chapter")
	statusFilter := r.URL.Query().Get("status")
	branchFilter := r.URL.Query().Get("branch")
	yearFilter := r.URL.Query().Get("year")
	domainFilter := r.URL.Query().Get("domain")
	search := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("search")))
	attendedOnly := r.URL.Query().Get("attendedOnly") == "true"

	var rawDocs []map[string]any
	if cached, ok := m.listCache.Get("all"); ok {
		rawDocs = cached
	} else {
		// Read all docs and skip isArchived==true in Go so legacy docs missing isArchived are still shown.
		it := m.fs.Collection("applications").Documents(r.Context())
		defer it.Stop()
		rawDocs = make([]map[string]any, 0)
		for {
			doc, err := it.Next()
			if err == iterator.Done {
				break
			}
			if err != nil {
				httpx.Error(w, http.StatusInternalServerError, "Failed to list applications.")
				return
			}
			d := doc.Data()
			if fsutil.Bool(d, "isArchived") {
				continue
			}
			d["id"] = doc.Ref.ID
			rawDocs = append(rawDocs, d)
		}
		m.listCache.Set("all", rawDocs, 2*time.Minute)
	}

	out := make([]map[string]any, 0)
	for _, d := range rawDocs {
		docID := fsutil.Str(d, "id")
		ch := fsutil.DefaultStr(fsutil.Str(d, "chapter"), "3.0")
		st := fsutil.DefaultStr(fsutil.Str(d, "status"), "Received")
		if chapter != "" && chapter != "all" && ch != chapter {
			continue
		}
		if statusFilter != "" && statusFilter != "all" && st != statusFilter {
			continue
		}
		if branchFilter != "" && branchFilter != "all" && !strings.EqualFold(fsutil.Str(d, "branch"), branchFilter) {
			continue
		}
		if yearFilter != "" && yearFilter != "all" && fsutil.Str(d, "yearOfStudy") != yearFilter {
			continue
		}
		if domainFilter != "" && domainFilter != "all" && fsutil.Str(d, "technicalDomain") != domainFilter && fsutil.Str(d, "nonTechnicalDomain") != domainFilter {
			continue
		}
		if attendedOnly && !fsutil.Bool(d, "interviewAttended") {
			continue
		}
		if search != "" {
			hay := strings.ToLower(fsutil.Str(d, "name") + " " + fsutil.Str(d, "email") + " " + fsutil.Str(d, "rollNo") + " " + docID)
			if !strings.Contains(hay, search) {
				continue
			}
		}
		out = append(out, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"applications": out, "disabled": false})
}

func (m *Module) analytics(w http.ResponseWriter, r *http.Request) {
	if r.URL.Query().Get("force") != "true" && !m.isLoadingEnabled(r.Context()) {
		httpx.JSON(w, http.StatusOK, map[string]any{
			"total":        0,
			"attended":     0,
			"hired":        0,
			"rejected":     0,
			"byBranch":     map[string]int{},
			"byYear":       map[string]int{},
			"byStatus":     map[string]int{},
			"disabled":     true,
		})
		return
	}
	chapter := r.URL.Query().Get("chapter")
	it := m.fs.Collection("applications").Documents(r.Context())
	defer it.Stop()

	branchCounts := map[string]int{}
	yearCounts := map[string]int{}
	statusCounts := map[string]int{}
	techCounts := map[string][2]int{}
	nonTechCounts := map[string][2]int{}
	var total, attended, hired, rejected int

	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to compute analytics.")
			return
		}
		if fsutil.Bool(doc.Data(), "isArchived") {
			continue
		}
		a := mapApplication(doc.Ref.ID, doc.Data())
		if chapter != "" && chapter != "all" && a.Chapter != chapter {
			continue
		}
		total++
		if a.InterviewAttended {
			attended++
		}
		switch a.Status {
		case "Hired":
			hired++
		case "Rejected":
			rejected++
		}
		statusCounts[a.Status]++
		if a.Branch != "" {
			branchCounts[a.Branch]++
		}
		if a.YearOfStudy != "" {
			yearCounts[a.YearOfStudy]++
		}
		if a.TechnicalDomain != "" {
			c := techCounts[a.TechnicalDomain]
			c[0]++
			if a.InterviewAttended {
				c[1]++
			}
			techCounts[a.TechnicalDomain] = c
		}
		if a.NonTechnicalDomain != "" {
			c := nonTechCounts[a.NonTechnicalDomain]
			c[0]++
			if a.InterviewAttended {
				c[1]++
			}
			nonTechCounts[a.NonTechnicalDomain] = c
		}
	}

	httpx.JSON(w, http.StatusOK, map[string]any{
		"totalApplications": total,
		"attendedCount":     attended,
		"hiredCount":        hired,
		"rejectedCount":     rejected,
		"branchCounts":      branchCounts,
		"yearCounts":        yearCounts,
		"statusCounts":      statusCounts,
		"techDomainCounts":  techCounts,
		"nonTechCounts":     nonTechCounts,
	})
}

func (m *Module) get(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	doc, err := m.fs.Collection("applications").Doc(id).Get(r.Context())
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "Application not found.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to load application.")
		return
	}
	d := doc.Data()
	d["id"] = doc.Ref.ID
	httpx.JSON(w, http.StatusOK, map[string]any{"application": d})
}

func (m *Module) updateStatus(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	var req StatusUpdateRequest
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil || req.Status == "" {
		httpx.Error(w, http.StatusBadRequest, "Status is required.")
		return
	}
	_, err := m.fs.Collection("applications").Doc(id).Update(r.Context(), []firestore.Update{
		{Path: "status", Value: req.Status},
		{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update application status.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		if doc, gErr := m.fs.Collection("applications").Doc(id).Get(r.Context()); gErr == nil {
			d := doc.Data()
			if email := fsutil.Str(d, "email"); email != "" {
				name := fsutil.Str(d, "name")
				newStatus := req.Status
				go func() {
					subj, body := mailer.ApplicationStatusEmail(name, id, newStatus, "", "https://mlscsvec.com/track")
					_ = m.mail.SendHTML(email, subj, body)
				}()
			}
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) updateAttendance(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	var req AttendanceUpdateRequest
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid attendance payload.")
		return
	}
	_, err := m.fs.Collection("applications").Doc(id).Update(r.Context(), []firestore.Update{
		{Path: "interviewAttended", Value: req.Attended},
		{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update attendance.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func mapApplication(id string, d map[string]any) Application {
	return Application{
		ID:                 id,
		Name:               fsutil.Str(d, "name"),
		Email:              fsutil.Str(d, "email"),
		RollNo:             fsutil.Str(d, "rollNo"),
		Branch:             fsutil.Str(d, "branch"),
		YearOfStudy:        fsutil.Str(d, "yearOfStudy"),
		TechnicalDomain:    fsutil.Str(d, "technicalDomain"),
		NonTechnicalDomain: fsutil.Str(d, "nonTechnicalDomain"),
		Status:             fsutil.DefaultStr(fsutil.Str(d, "status"), "Received"),
		Chapter:            fsutil.DefaultStr(fsutil.Str(d, "chapter"), "3.0"),
		InterviewAttended:  fsutil.Bool(d, "interviewAttended"),
		IsRecommended:      fsutil.Bool(d, "isRecommended"),
		IsManualSelected:   fsutil.Bool(d, "isManualSelected"),
		SubmittedAt:        fsutil.ISO(d, "submittedAt"),
	}
}
