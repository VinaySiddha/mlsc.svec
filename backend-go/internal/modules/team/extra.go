package team

import (
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"sort"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// WithMailer attaches an optional SMTP mailer for invites & profile edit links.
func (m *Module) WithMailer(mail *mailer.Client) *Module {
	m.mail = mail
	return m
}

func newToken() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (m *Module) listCategories(w http.ResponseWriter, r *http.Request) {
	it := m.fs.Collection("teamCategories").Documents(r.Context())
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to fetch categories.")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		out = append(out, d)
	}
	sort.Slice(out, func(i, j int) bool {
		return fsutil.Int(out[i], "order") < fsutil.Int(out[j], "order")
	})
	httpx.JSON(w, http.StatusOK, map[string]any{"categories": out})
}

func (m *Module) getCategory(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid category ID.")
		return
	}
	doc, err := m.fs.Collection("teamCategories").Doc(id).Get(r.Context())
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "Category not found.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to fetch category.")
		return
	}
	d := doc.Data()
	d["id"] = doc.Ref.ID
	httpx.JSON(w, http.StatusOK, map[string]any{"category": d})
}

func (m *Module) createCategory(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 16<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid category payload.")
		return
	}
	body["createdAt"] = time.Now().UTC().Format(time.RFC3339)
	ref, _, err := m.fs.Collection("teamCategories").Add(r.Context(), body)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to create category.")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": ref.ID})
}

func (m *Module) updateCategory(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid category ID.")
		return
	}
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 16<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid category payload.")
		return
	}
	delete(body, "id")
	body["updatedAt"] = time.Now().UTC().Format(time.RFC3339)
	if _, err := m.fs.Collection("teamCategories").Doc(id).Set(r.Context(), body, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update category.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) deleteCategory(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid category ID.")
		return
	}
	if _, err := m.fs.Collection("teamCategories").Doc(id).Delete(r.Context()); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete category.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) listAdminMembers(w http.ResponseWriter, r *http.Request) {
	chapter := strings.TrimSpace(r.URL.Query().Get("chapter"))
	it := m.fs.Collection("teamMembers").Documents(r.Context())
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load team members.")
			return
		}
		d := doc.Data()
		if chapter != "" && fsutil.DefaultStr(fsutil.Str(d, "chapter"), "3.0") != chapter {
			continue
		}
		d["id"] = doc.Ref.ID
		out = append(out, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"members": out})
}

func (m *Module) getMember(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid member ID.")
		return
	}
	doc, err := m.fs.Collection("teamMembers").Doc(id).Get(r.Context())
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "Member not found.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to fetch member.")
		return
	}
	d := doc.Data()
	d["id"] = doc.Ref.ID
	delete(d, "onboardingToken")
	httpx.JSON(w, http.StatusOK, map[string]any{"member": d})
}

func (m *Module) inviteMember(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid invitation payload.")
		return
	}
	name, _ := body["name"].(string)
	email, _ := body["email"].(string)
	if strings.TrimSpace(name) == "" || strings.TrimSpace(email) == "" {
		httpx.Error(w, http.StatusBadRequest, "Name and email are required.")
		return
	}
	token := newToken()
	body["onboardingToken"] = token
	body["status"] = "pending"
	body["createdAt"] = time.Now().UTC().Format(time.RFC3339)

	ref, _, err := m.fs.Collection("teamMembers").Add(r.Context(), body)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to invite team member.")
		return
	}

	if m.mail != nil && m.mail.Configured() {
		link := "https://mlscsvec.com/onboard/" + token
		role, _ := body["role"].(string)
		chapter, _ := body["chapter"].(string)
		subj, htmlBody := mailer.TeamInviteEmail(name, role, chapter, link, false)
		_ = m.mail.SendHTML(email, subj, htmlBody)
	}

	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": ref.ID})
}

func (m *Module) updateMember(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid member ID.")
		return
	}
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid update payload.")
		return
	}
	delete(body, "id")
	body["updatedAt"] = time.Now().UTC().Format(time.RFC3339)
	if _, err := m.fs.Collection("teamMembers").Doc(id).Set(r.Context(), body, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update team member.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) getByToken(w http.ResponseWriter, r *http.Request) {
	tok := strings.TrimSpace(chi.URLParam(r, "token"))
	if len(tok) < 8 {
		httpx.Error(w, http.StatusBadRequest, "Invalid onboarding token.")
		return
	}
	it := m.fs.Collection("teamMembers").Where("onboardingToken", "==", tok).Limit(1).Documents(r.Context())
	defer it.Stop()
	doc, err := it.Next()
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Invalid or expired onboarding link.")
		return
	}
	d := doc.Data()
	d["id"] = doc.Ref.ID
	delete(d, "onboardingToken")
	httpx.JSON(w, http.StatusOK, map[string]any{"member": d})
}

func (m *Module) completeOnboarding(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Token        string `json:"token"`
		Role         string `json:"role"`
		CategoryID   string `json:"categoryId"`
		CategoryName string `json:"categoryName"`
		SubDomain    string `json:"subDomain"`
		LinkedIn     string `json:"linkedin"`
		Image        string `json:"image"`
	}
	if err := httpx.DecodeJSON(w, r, &body, 16<<10); err != nil || strings.TrimSpace(body.Token) == "" {
		httpx.Error(w, http.StatusBadRequest, "Onboarding token is required.")
		return
	}
	ctx := r.Context()
	it := m.fs.Collection("teamMembers").Where("onboardingToken", "==", body.Token).Limit(1).Documents(ctx)
	defer it.Stop()
	doc, err := it.Next()
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Invalid or expired onboarding link.")
		return
	}
	updates := map[string]any{
		"status":          "active",
		"onboardingToken": firestore.Delete,
		"updatedAt":       time.Now().UTC().Format(time.RFC3339),
	}
	if strings.TrimSpace(body.Role) != "" {
		updates["role"] = strings.TrimSpace(body.Role)
	}
	if strings.TrimSpace(body.CategoryID) != "" {
		updates["categoryId"] = strings.TrimSpace(body.CategoryID)
	}
	if strings.TrimSpace(body.CategoryName) != "" {
		updates["categoryName"] = strings.TrimSpace(body.CategoryName)
	}
	if strings.TrimSpace(body.SubDomain) != "" {
		updates["subDomain"] = strings.TrimSpace(body.SubDomain)
	}
	if body.LinkedIn != "" {
		updates["linkedin"] = body.LinkedIn
	}
	if body.Image != "" {
		updates["image"] = body.Image
	}
	if _, err := doc.Ref.Set(ctx, updates, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to activate profile.")
		return
	}
	d := doc.Data()
	d["id"] = doc.Ref.ID
	d["status"] = "active"
	for k, v := range updates {
		if k != "onboardingToken" {
			d[k] = v
		}
	}
	delete(d, "onboardingToken")
	if m.mail != nil && m.mail.Configured() {
		if email := fsutil.Str(d, "email"); email != "" {
			name := fsutil.Str(d, "name")
			role := fsutil.Str(d, "role")
			profileURL := "https://mlscsvec.com/id/" + doc.Ref.ID
			go func() {
				subj, htmlBody := mailer.OnboardingCompletedEmail(name, role, profileURL)
				_ = m.mail.SendHTML(email, subj, htmlBody)
			}()
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "member": d})
}

func (m *Module) bulkImportMembers(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Chapter    string `json:"chapter"`
		SendEmails bool   `json:"sendEmails"`
		Members    []struct {
			Name         string `json:"name"`
			Email        string `json:"email"`
			Role         string `json:"role"`
			CategoryID   string `json:"categoryId"`
			CategoryName string `json:"categoryName"`
			SubDomain    string `json:"subDomain"`
		} `json:"members"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 256<<10); err != nil || len(req.Members) == 0 {
		httpx.Error(w, http.StatusBadRequest, "Provide at least one member to import.")
		return
	}
	chapter := strings.TrimSpace(req.Chapter)
	if chapter == "" {
		chapter = "4.0"
	}
	ctx := r.Context()
	now := time.Now().UTC().Format(time.RFC3339)
	imported := 0
	emailed := 0
	for _, mem := range req.Members {
		name := strings.TrimSpace(mem.Name)
		email := strings.TrimSpace(strings.ToLower(mem.Email))
		if name == "" || email == "" {
			continue
		}
		tok := newToken()
		role := strings.TrimSpace(mem.Role)
		if role == "" {
			role = "Member"
		}
		docData := map[string]any{
			"name":            name,
			"email":           email,
			"role":            role,
			"categoryId":      strings.TrimSpace(mem.CategoryID),
			"categoryName":    strings.TrimSpace(mem.CategoryName),
			"subDomain":       strings.TrimSpace(mem.SubDomain),
			"chapter":         chapter,
			"status":          "pending",
			"onboardingToken": tok,
			"createdAt":       now,
		}
		if _, _, err := m.fs.Collection("teamMembers").Add(ctx, docData); err != nil {
			continue
		}
		imported++
		if req.SendEmails && m.mail != nil && m.mail.Configured() {
			link := "https://mlscsvec.com/onboard/" + tok
			subj, htmlBody := mailer.TeamInviteEmail(name, role, chapter, link, false)
			if err := m.mail.SendHTML(email, subj, htmlBody); err == nil {
				emailed++
			}
		}
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{
		"success":  true,
		"imported": imported,
		"emailed":  emailed,
		"chapter":  chapter,
	})
}

func (m *Module) resendInvite(w http.ResponseWriter, r *http.Request) {
	m.sendMemberLink(w, r, "invite")
}

func (m *Module) sendEditLink(w http.ResponseWriter, r *http.Request) {
	m.sendMemberLink(w, r, "edit")
}

func (m *Module) sendMemberLink(w http.ResponseWriter, r *http.Request, kind string) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid member ID.")
		return
	}
	if m.mail == nil || !m.mail.Configured() {
		httpx.Error(w, http.StatusServiceUnavailable, "SMTP mailer is not configured.")
		return
	}
	doc, err := m.fs.Collection("teamMembers").Doc(id).Get(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Member not found.")
		return
	}
	d := doc.Data()
	email := fsutil.Str(d, "email")
	name := fsutil.Str(d, "name")
	if email == "" {
		httpx.Error(w, http.StatusBadRequest, "Member has no email address.")
		return
	}
	var subject, htmlBody string
	if kind == "invite" {
		tok := fsutil.Str(d, "onboardingToken")
		if tok == "" {
			tok = newToken()
			_, _ = doc.Ref.Update(r.Context(), []firestore.Update{{Path: "onboardingToken", Value: tok}})
		}
		subject, htmlBody = mailer.TeamInviteEmail(
			name, fsutil.Str(d, "role"), fsutil.Str(d, "chapter"), "https://mlscsvec.com/onboard/"+tok, true,
		)
	} else {
		subject, htmlBody = mailer.TeamProfileEditEmail(name, "https://mlscsvec.com/profile/edit/"+id)
	}
	if err := m.mail.SendHTML(email, subject, htmlBody); err != nil {
		httpx.Error(w, http.StatusBadGateway, "Failed to send email.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) bulkResendInvites(w http.ResponseWriter, r *http.Request) {
	m.bulkSendLinks(w, r, "invite")
}

func (m *Module) bulkSendEditLinks(w http.ResponseWriter, r *http.Request) {
	m.bulkSendLinks(w, r, "edit")
}

func (m *Module) bulkSendLinks(w http.ResponseWriter, r *http.Request, kind string) {
	if m.mail == nil || !m.mail.Configured() {
		httpx.Error(w, http.StatusServiceUnavailable, "SMTP mailer is not configured.")
		return
	}
	it := m.fs.Collection("teamMembers").Documents(r.Context())
	defer it.Stop()
	count := 0
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to scan team members.")
			return
		}
		d := doc.Data()
		if kind == "invite" && fsutil.Str(d, "status") == "active" {
			continue
		}
		email := fsutil.Str(d, "email")
		if email == "" {
			continue
		}
		name := fsutil.Str(d, "name")
		var subj, htmlBody string
		if kind == "invite" {
			tok := fsutil.Str(d, "onboardingToken")
			if tok == "" {
				continue
			}
			subj, htmlBody = mailer.TeamInviteEmail(name, fsutil.Str(d, "role"), fsutil.Str(d, "chapter"), "https://mlscsvec.com/onboard/"+tok, true)
		} else {
			subj, htmlBody = mailer.TeamProfileEditEmail(name, "https://mlscsvec.com/profile/edit/"+doc.Ref.ID)
		}
		if err := m.mail.SendHTML(email, subj, htmlBody); err == nil {
			count++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "count": count})
}
