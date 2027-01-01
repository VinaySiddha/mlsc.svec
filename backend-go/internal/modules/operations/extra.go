package operations

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"html"
	"net/http"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
)

const adminOpsEmail = "vinaysiddha19@gmail.com"

// WithMailer attaches an optional SMTP mailer for contributor/bug/service emails.
func (m *Module) WithMailer(mail *mailer.Client) *Module {
	m.mail = mail
	return m
}

// WithHealthFlags reports AI & SMTP configuration status from /operations/health.
func (m *Module) WithHealthFlags(aiConfigured bool) *Module {
	m.aiConfigured = aiConfigured
	return m
}

func shortID() string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (m *Module) healthCheck(w http.ResponseWriter, r *http.Request) {
	start := time.Now()
	it := m.fs.Collection("systemLogs").Limit(1).Documents(r.Context())
	_, err := it.Next()
	it.Stop()
	latency := time.Since(start).Milliseconds()

	dbStatus := "operational"
	if err != nil && err != iterator.Done {
		dbStatus = "degraded"
		latency = -1
	}
	aiStatus := "offline"
	if m.aiConfigured {
		aiStatus = "operational"
	}
	mailStatus := "offline"
	if m.mail != nil && m.mail.Configured() {
		mailStatus = "operational"
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"success":    err == nil || err == iterator.Done,
		"dbStatus":   dbStatus,
		"dbLatency":  latency,
		"aiStatus":   aiStatus,
		"mailStatus": mailStatus,
		"serverTime": time.Now().UTC().Format(time.RFC3339),
	})
}

func (m *Module) createLog(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 16<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid log payload.")
		return
	}
	t, _ := body["type"].(string)
	if t != "activity" && t != "error" {
		t = "activity"
	}
	body["type"] = t
	body["timestamp"] = time.Now().UTC().Format(time.RFC3339)
	if _, _, err := m.fs.Collection("systemLogs").Add(r.Context(), body); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to write log.")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true})
}

func (m *Module) toggleBugUpvote(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid bug ID.")
		return
	}
	var req struct {
		UserEmail string `json:"userEmail"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil || strings.TrimSpace(req.UserEmail) == "" {
		httpx.Error(w, http.StatusBadRequest, "userEmail is required.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("bugReports").Doc(id)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Bug report not found.")
		return
	}
	existing := fsutil.StrSlice(doc.Data(), "upvotedBy")
	found := false
	next := make([]string, 0, len(existing)+1)
	for _, e := range existing {
		if strings.EqualFold(e, req.UserEmail) {
			found = true
			continue
		}
		next = append(next, e)
	}
	if !found {
		next = append(next, req.UserEmail)
	}
	if _, err := ref.Update(ctx, []firestore.Update{{Path: "upvotedBy", Value: next}}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update upvotes.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) addBugComment(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid bug ID.")
		return
	}
	var req struct {
		UserName  string `json:"userName"`
		UserEmail string `json:"userEmail"`
		Content   string `json:"content"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 8192); err != nil || strings.TrimSpace(req.Content) == "" {
		httpx.Error(w, http.StatusBadRequest, "Comment content is required.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("bugReports").Doc(id)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Bug report not found.")
		return
	}
	comments, _ := doc.Data()["comments"].([]any)
	comments = append(comments, map[string]any{
		"id":        shortID(),
		"userName":  req.UserName,
		"userEmail": req.UserEmail,
		"content":   req.Content,
		"createdAt": time.Now().UTC().Format(time.RFC3339),
	})
	if _, err := ref.Update(ctx, []firestore.Update{{Path: "comments", Value: comments}}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to add comment.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) reopenBug(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid bug ID.")
		return
	}
	var req struct {
		Identifier string `json:"identifier"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil || strings.TrimSpace(req.Identifier) == "" {
		httpx.Error(w, http.StatusBadRequest, "identifier is required.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("bugReports").Doc(id)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Bug report not found.")
		return
	}
	d := doc.Data()
	uid := fsutil.Str(d, "userId")
	uemail := fsutil.Str(d, "userEmail")
	matches := (uid != "" && uid != "anonymous" && uid == req.Identifier) ||
		(uemail != "" && strings.EqualFold(uemail, req.Identifier))
	if !matches {
		httpx.Error(w, http.StatusForbidden, "Unauthorized: Only the reporter of this bug can reopen it.")
		return
	}
	comments, _ := d["comments"].([]any)
	comments = append(comments, map[string]any{
		"id":        shortID(),
		"userName":  fsutil.DefaultStr(fsutil.Str(d, "userName"), "Reporter"),
		"userEmail": "system@mlscsvec.org",
		"content":   "reopened this issue",
		"createdAt": time.Now().UTC().Format(time.RFC3339),
	})
	if _, err := ref.Update(ctx, []firestore.Update{
		{Path: "status", Value: "open"},
		{Path: "comments", Value: comments},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to reopen bug.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) submitContributor(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid contributor payload.")
		return
	}
	body["status"] = "pending"
	body["createdAt"] = time.Now().UTC().Format(time.RFC3339)
	ref, _, err := m.fs.Collection("contributions").Add(r.Context(), body)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to submit contributor application.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		name, _ := body["name"].(string)
		email, _ := body["email"].(string)
		_ = m.mail.SendHTML(adminOpsEmail, "[Contributor App] New Submission: "+name, fmt.Sprintf("<p>New contributor request from %s (%s).</p>", html.EscapeString(name), html.EscapeString(email)))
		if email != "" {
			_ = m.mail.SendHTML(email, "Contributor Application Received - MLSC SVEC", fmt.Sprintf("<p>Hi %s,</p><p>Your contributor application has been received and is under review.</p>", html.EscapeString(name)))
		}
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": ref.ID})
}

func (m *Module) approveContributor(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("contributions").Doc(id)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Contributor application not found.")
		return
	}
	if _, err := ref.Update(ctx, []firestore.Update{
		{Path: "status", Value: "approved"},
		{Path: "approvedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to approve contributor.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		d := doc.Data()
		if email := fsutil.Str(d, "email"); email != "" {
			_ = m.mail.SendHTML(email, "Welcome to the MLSC Developer Force!", fmt.Sprintf("<p>Hi %s,</p><p>Your open source contributor status has been approved! Access your dashboard at <a href=\"https://mlscsvec.com/contribute/dashboard\">mlscsvec.com/contribute/dashboard</a>.</p>", html.EscapeString(fsutil.Str(d, "name"))))
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) requestContributorDetails(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	var req struct {
		Feedback string `json:"feedback"`
	}
	_ = httpx.DecodeJSON(w, r, &req, 8192)
	ctx := r.Context()
	ref := m.fs.Collection("contributions").Doc(id)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Contributor application not found.")
		return
	}
	if _, err := ref.Update(ctx, []firestore.Update{
		{Path: "status", Value: "insufficient"},
		{Path: "feedback", Value: req.Feedback},
		{Path: "feedbackAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to request details.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		d := doc.Data()
		if email := fsutil.Str(d, "email"); email != "" {
			link := "https://mlscsvec.com/contribute/reverify?id=" + id
			_ = m.mail.SendHTML(email, "Action Required: Contributor Application details need update",
				fmt.Sprintf("<p>Hi %s,</p><p>Feedback: %s</p><p><a href=\"%s\">Update & Resubmit</a></p>",
					html.EscapeString(fsutil.Str(d, "name")), html.EscapeString(req.Feedback), html.EscapeString(link)))
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) resubmitContributor(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	var req struct {
		GitHub  string `json:"github"`
		Skills  string `json:"skills"`
		Message string `json:"message"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 16<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid resubmission payload.")
		return
	}
	if _, err := m.fs.Collection("contributions").Doc(id).Update(r.Context(), []firestore.Update{
		{Path: "github", Value: req.GitHub},
		{Path: "skills", Value: req.Skills},
		{Path: "message", Value: req.Message},
		{Path: "status", Value: "resubmitted"},
		{Path: "resubmittedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to resubmit contributor application.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) submitPR(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid PR payload.")
		return
	}
	body["status"] = "pending"
	body["createdAt"] = time.Now().UTC().Format(time.RFC3339)
	ref, _, err := m.fs.Collection("pullRequests").Add(r.Context(), body)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to submit PR request.")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": ref.ID})
}

func (m *Module) mergePR(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid PR ID.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("pullRequests").Doc(id)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "PR request not found.")
		return
	}
	if _, err := ref.Update(ctx, []firestore.Update{
		{Path: "status", Value: "merged"},
		{Path: "mergedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to merge PR.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		d := doc.Data()
		if email := fsutil.Str(d, "email"); email != "" {
			_ = m.mail.SendHTML(email, "Your Pull Request has been Merged!", fmt.Sprintf("<p>Hi %s,</p><p>Your PR <strong>%s</strong> has been merged!</p>", html.EscapeString(fsutil.Str(d, "name")), html.EscapeString(fsutil.Str(d, "title"))))
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) submitService(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid service request payload.")
		return
	}
	body["status"] = "pending"
	body["createdAt"] = time.Now().UTC().Format(time.RFC3339)
	ref, _, err := m.fs.Collection("serviceRequests").Add(r.Context(), body)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to submit service request.")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": ref.ID})
}

func (m *Module) executeService(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid service request ID.")
		return
	}
	var req struct {
		ServiceID   string `json:"serviceId"`
		Parameters  string `json:"parameters"`
		Description string `json:"description"`
		UserEmail   string `json:"userEmail"`
		UserName    string `json:"userName"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 64<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid execution payload.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("serviceRequests").Doc(id)
	_, _ = ref.Update(ctx, []firestore.Update{{Path: "status", Value: "running"}})
	if m.mail != nil && m.mail.Configured() && req.UserEmail != "" {
		_ = m.mail.SendHTML(req.UserEmail, fmt.Sprintf("MLSC Service Executed: %s", req.ServiceID),
			fmt.Sprintf("<p>Hi %s,</p><p>Your automated service request (<strong>%s</strong>) has been completed.</p>",
				html.EscapeString(req.UserName), html.EscapeString(req.ServiceID)))
	}
	if _, err := ref.Update(ctx, []firestore.Update{
		{Path: "status", Value: "completed"},
		{Path: "completedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to complete service request.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}
