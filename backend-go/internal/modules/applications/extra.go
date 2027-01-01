package applications

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"net/http"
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

func genRefID(prefix string) string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return prefix + "-" + strings.ToUpper(hex.EncodeToString(b))
}

func (m *Module) submitPublic(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 64<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid application payload.")
		return
	}
	name := strings.TrimSpace(anyStr(body["name"]))
	email := strings.TrimSpace(strings.ToLower(anyStr(body["email"])))
	rollNo := strings.ToUpper(strings.TrimSpace(anyStr(body["rollNo"])))
	if name == "" || email == "" || rollNo == "" {
		httpx.Error(w, http.StatusBadRequest, "Name, email, and roll number are required.")
		return
	}
	ctx := r.Context()
	activeChapter := m.getActiveChapter(ctx)
	refID := genRefID("MLSC")

	doc := map[string]any{}
	for k, v := range body {
		// Prevent client from overriding server-managed fields
		switch k {
		case "status", "isArchived", "isRecommended", "isManualSelected", "interviewAttended", "review", "score", "averageScore":
			continue
		default:
			doc[k] = v
		}
	}
	doc["name"] = name
	doc["email"] = email
	doc["rollNo"] = rollNo
	doc["status"] = "Received"
	doc["chapter"] = activeChapter
	doc["isArchived"] = false
	doc["interviewAttended"] = false
	doc["isRecommended"] = false
	doc["submittedAt"] = time.Now().UTC().Format(time.RFC3339)

	if _, err := m.fs.Collection("applications").Doc(refID).Set(ctx, doc); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to submit application.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		domain := anyStr(doc["technicalDomain"])
		go func() {
			subj, body := mailer.ApplicationReceivedEmail(name, refID, domain, "https://mlscsvec.com/track")
			_ = m.mail.SendHTML(email, subj, body)
		}()
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "referenceId": refID})
}

func (m *Module) internalRegister(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid registration payload.")
		return
	}
	ctx := r.Context()
	refID := genRefID("INT")
	body["status"] = "Received"
	body["isArchived"] = false
	body["isInternal"] = true
	body["chapter"] = m.getActiveChapter(ctx)
	body["submittedAt"] = time.Now().UTC().Format(time.RFC3339)

	if _, err := m.fs.Collection("applications").Doc(refID).Set(ctx, body); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to submit internal registration.")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "referenceId": refID})
}

func (m *Module) trackPublic(w http.ResponseWriter, r *http.Request) {
	id := strings.ToUpper(strings.TrimSpace(chi.URLParam(r, "id")))
	if !httpx.IsValidDocID(id) || len(id) < 4 {
		httpx.Error(w, http.StatusBadRequest, "Please enter a valid Reference ID.")
		return
	}
	doc, err := m.fs.Collection("applications").Doc(id).Get(r.Context())
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "No application found with that Reference ID.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to look up application.")
		return
	}
	d := doc.Data()
	// Expose only safe public fields — never scores, remarks, or panel data.
	httpx.JSON(w, http.StatusOK, map[string]any{
		"application": map[string]any{
			"id":                 doc.Ref.ID,
			"name":               fsutil.Str(d, "name"),
			"email":              fsutil.Str(d, "email"),
			"technicalDomain":    fsutil.Str(d, "technicalDomain"),
			"nonTechnicalDomain": fsutil.Str(d, "nonTechnicalDomain"),
			"status":             fsutil.DefaultStr(fsutil.Str(d, "status"), "Received"),
			"submittedAt":        fsutil.ISO(d, "submittedAt"),
		},
	})
}

func (m *Module) hiringStatus(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	settingsDoc, err := m.fs.Collection("settings").Doc("global").Get(ctx)
	activeChapter := "4.0"
	isOpenRaw := false
	regLimit := 0
	deadlineStr := ""
	if err == nil && settingsDoc.Exists() {
		sd := settingsDoc.Data()
		activeChapter = fsutil.DefaultStr(fsutil.Str(sd, "activeChapter"), "4.0")
		deadlineStr = fsutil.ISO(sd, "deadline")
		if chapters, ok := sd["chapters"].(map[string]any); ok {
			if ch, ok := chapters[activeChapter].(map[string]any); ok {
				isOpenRaw = fsutil.Bool(ch, "isHiringOpen")
				regLimit = fsutil.Int(ch, "registrationLimit")
			}
		} else {
			isOpenRaw = fsutil.Bool(sd, "isHiringOpen")
			regLimit = fsutil.Int(sd, "registrationLimit")
		}
	}

	currentCount := 0
	it := m.fs.Collection("applications").Documents(ctx)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			break
		}
		d := doc.Data()
		if fsutil.Bool(d, "isArchived") {
			continue
		}
		if fsutil.DefaultStr(fsutil.Str(d, "chapter"), "3.0") == activeChapter {
			currentCount++
		}
	}
	it.Stop()

	isLimitReached := regLimit > 0 && currentCount >= regLimit
	isDeadlinePassed := false
	if deadlineStr != "" {
		if t, err := time.Parse(time.RFC3339, deadlineStr); err == nil && time.Now().After(t) {
			isDeadlinePassed = true
		}
	}

	httpx.JSON(w, http.StatusOK, map[string]any{
		"isHiringOpen":      isOpenRaw && !isLimitReached && !isDeadlinePassed,
		"isHiringOpenRaw":   isOpenRaw,
		"isLimitReached":    isLimitReached,
		"isDeadlinePassed":  isDeadlinePassed,
		"registrationLimit": regLimit,
		"currentCount":      currentCount,
		"activeChapter":     activeChapter,
	})
}

func (m *Module) getDeadline(w http.ResponseWriter, r *http.Request) {
	doc, err := m.fs.Collection("settings").Doc("global").Get(r.Context())
	if err != nil {
		httpx.JSON(w, http.StatusOK, map[string]any{"deadline": nil})
		return
	}
	dl := fsutil.ISO(doc.Data(), "deadline")
	if dl == "" {
		httpx.JSON(w, http.StatusOK, map[string]any{"deadline": nil})
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"deadline": dl})
}

func (m *Module) setDeadline(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Deadline string `json:"deadline"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil || req.Deadline == "" {
		httpx.Error(w, http.StatusBadRequest, "Valid deadline ISO string is required.")
		return
	}
	if _, err := m.fs.Collection("settings").Doc("global").Set(r.Context(), map[string]any{
		"deadline":  req.Deadline,
		"updatedAt": time.Now().UTC().Format(time.RFC3339),
	}, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update deadline.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) toggleHiringStatus(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IsOpen bool `json:"isOpen"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 1024); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid payload.")
		return
	}
	ctx := r.Context()
	ch := m.getActiveChapter(ctx)
	if _, err := m.fs.Collection("settings").Doc("global").Set(ctx, map[string]any{
		"isHiringOpen": req.IsOpen,
		"chapters": map[string]any{
			ch: map[string]any{"isHiringOpen": req.IsOpen},
		},
		"updatedAt": time.Now().UTC().Format(time.RFC3339),
	}, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to toggle hiring status.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) saveReview(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid review payload.")
		return
	}
	delete(body, "id")
	body["interviewAttended"] = true
	body["reviewedAt"] = time.Now().UTC().Format(time.RFC3339)
	body["updatedAt"] = time.Now().UTC().Format(time.RFC3339)
	if _, err := m.fs.Collection("applications").Doc(id).Set(r.Context(), body, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to save review.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) toggleRecommendation(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	var req struct {
		IsRecommended bool `json:"isRecommended"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 1024); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid payload.")
		return
	}
	if _, err := m.fs.Collection("applications").Doc(id).Update(r.Context(), []firestore.Update{
		{Path: "isRecommended", Value: req.IsRecommended},
		{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to toggle recommendation.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) updateDetails(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid update payload.")
		return
	}
	delete(body, "id")
	body["updatedAt"] = time.Now().UTC().Format(time.RFC3339)
	if _, err := m.fs.Collection("applications").Doc(id).Set(r.Context(), body, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update application.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) deleteApplication(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid application ID.")
		return
	}
	if _, err := m.fs.Collection("applications").Doc(id).Delete(r.Context()); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete application.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) syncReviewed(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	it := m.fs.Collection("applications").Where("isArchived", "==", false).Documents(ctx)
	defer it.Stop()
	updated := 0
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to sync applications.")
			return
		}
		d := doc.Data()
		_, hasReviewed := d["reviewedAt"]
		if (hasReviewed || fsutil.Str(d, "status") == "Interviewed") && !fsutil.Bool(d, "interviewAttended") {
			if _, err := doc.Ref.Update(ctx, []firestore.Update{
				{Path: "interviewAttended", Value: true},
				{Path: "status", Value: "Interviewed"},
				{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
			}); err == nil {
				updated++
			}
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "updatedCount": updated})
}

func (m *Module) bulkUpdateByIDs(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IDs    []string `json:"ids"`
		Status string   `json:"status"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 64<<10); err != nil || req.Status == "" || len(req.IDs) == 0 {
		httpx.Error(w, http.StatusBadRequest, "ids and status are required.")
		return
	}
	ctx := r.Context()
	now := time.Now().UTC().Format(time.RFC3339)
	count := 0
	for _, id := range req.IDs {
		if !httpx.IsValidDocID(id) {
			continue
		}
		if _, err := m.fs.Collection("applications").Doc(id).Update(ctx, []firestore.Update{
			{Path: "status", Value: req.Status},
			{Path: "updatedAt", Value: now},
		}); err == nil {
			count++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "count": count})
}

func (m *Module) bulkUpdateStatus(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Filters map[string]any `json:"filters"`
		Status  string         `json:"status"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 32<<10); err != nil || req.Status == "" {
		httpx.Error(w, http.StatusBadRequest, "status is required.")
		return
	}
	ctx := r.Context()
	statusFilter := anyStr(req.Filters["status"])
	domainFilter := anyStr(req.Filters["domain"])
	chapterFilter := anyStr(req.Filters["chapter"])

	it := m.fs.Collection("applications").Where("isArchived", "==", false).Documents(ctx)
	defer it.Stop()
	now := time.Now().UTC().Format(time.RFC3339)
	count := 0
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Bulk update failed.")
			return
		}
		d := doc.Data()
		if chapterFilter != "" && fsutil.DefaultStr(fsutil.Str(d, "chapter"), "3.0") != chapterFilter {
			continue
		}
		if statusFilter != "" && statusFilter != "all" && fsutil.Str(d, "status") != statusFilter {
			continue
		}
		if domainFilter != "" && domainFilter != "all" && fsutil.Str(d, "technicalDomain") != domainFilter && fsutil.Str(d, "nonTechnicalDomain") != domainFilter {
			continue
		}
		if _, err := doc.Ref.Update(ctx, []firestore.Update{
			{Path: "status", Value: req.Status},
			{Path: "updatedAt", Value: now},
		}); err == nil {
			count++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "updatedCount": count})
}

func (m *Module) bulkUpdateFromCSV(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Candidates []struct {
			RollNo string `json:"rollNo"`
		} `json:"candidates"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 256<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid CSV payload.")
		return
	}
	rollSet := map[string]bool{}
	for _, c := range req.Candidates {
		rn := strings.ToUpper(strings.TrimSpace(c.RollNo))
		if rn != "" {
			rollSet[rn] = true
		}
	}
	ctx := r.Context()
	it := m.fs.Collection("applications").Where("isArchived", "==", false).Documents(ctx)
	defer it.Stop()
	now := time.Now().UTC().Format(time.RFC3339)
	count := 0
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "CSV bulk update failed.")
			return
		}
		if rollSet[strings.ToUpper(strings.TrimSpace(fsutil.Str(doc.Data(), "rollNo")))] {
			if _, err := doc.Ref.Update(ctx, []firestore.Update{
				{Path: "status", Value: "Hired"},
				{Path: "updatedAt", Value: now},
			}); err == nil {
				count++
			}
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "count": count})
}

func (m *Module) hiredList(w http.ResponseWriter, r *http.Request) {
	it := m.fs.Collection("applications").Where("status", "==", "Hired").Documents(r.Context())
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to load hired candidates.")
			return
		}
		d := doc.Data()
		out = append(out, map[string]any{
			"id":                 doc.Ref.ID,
			"name":               fsutil.Str(d, "name"),
			"rollNo":             fsutil.Str(d, "rollNo"),
			"email":              fsutil.Str(d, "email"),
			"branch":             fsutil.Str(d, "branch"),
			"yearOfStudy":        fsutil.Str(d, "yearOfStudy"),
			"technicalDomain":    fsutil.Str(d, "technicalDomain"),
			"nonTechnicalDomain": fsutil.Str(d, "nonTechnicalDomain"),
		})
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"candidates": out})
}

func (m *Module) interviewAnalytics(w http.ResponseWriter, r *http.Request) {
	chapter := r.URL.Query().Get("chapter")
	ctx := r.Context()
	it := m.fs.Collection("applications").Documents(ctx)
	defer it.Stop()
	domainStats := map[string]map[string]int{}
	total, interviewed, recommended, hired := 0, 0, 0, 0
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to compute interview analytics.")
			return
		}
		d := doc.Data()
		if fsutil.Bool(d, "isArchived") {
			continue
		}
		if chapter != "" && chapter != "all" && fsutil.DefaultStr(fsutil.Str(d, "chapter"), "3.0") != chapter {
			continue
		}
		total++
		dom := fsutil.DefaultStr(fsutil.Str(d, "technicalDomain"), "General")
		if _, ok := domainStats[dom]; !ok {
			domainStats[dom] = map[string]int{"total": 0, "attended": 0, "recommended": 0, "hired": 0}
		}
		domainStats[dom]["total"]++
		if fsutil.Bool(d, "interviewAttended") {
			interviewed++
			domainStats[dom]["attended"]++
		}
		if fsutil.Bool(d, "isRecommended") {
			recommended++
			domainStats[dom]["recommended"]++
		}
		if fsutil.Str(d, "status") == "Hired" {
			hired++
			domainStats[dom]["hired"]++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"analytics": map[string]any{
			"total":       total,
			"interviewed": interviewed,
			"recommended": recommended,
			"hired":       hired,
			"byDomain":    domainStats,
		},
	})
}

func (m *Module) listPanels(w http.ResponseWriter, r *http.Request) {
	it := m.fs.Collection("panels").Documents(r.Context())
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to fetch panels.")
			return
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		out = append(out, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"panels": out})
}

func (m *Module) finalizeCycle(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	it := m.fs.Collection("applications").Where("isArchived", "==", false).Documents(ctx)
	defer it.Stop()
	archived := 0
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to finalize hiring cycle.")
			return
		}
		if _, err := doc.Ref.Update(ctx, []firestore.Update{
			{Path: "isArchived", Value: true},
			{Path: "archivedAt", Value: time.Now().UTC().Format(time.RFC3339)},
		}); err == nil {
			archived++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "archivedCount": archived})
}

func (m *Module) cleanChapter(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Chapter string `json:"chapter"`
	}
	_ = httpx.DecodeJSON(w, r, &req, 4096)
	ch := strings.TrimSpace(req.Chapter)
	if ch == "" {
		ch = "4.0"
	}
	ctx := r.Context()
	it := m.fs.Collection("applications").Where("chapter", "==", ch).Documents(ctx)
	defer it.Stop()
	deleted := 0
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to clean chapter applicants.")
			return
		}
		if _, err := doc.Ref.Delete(ctx); err == nil {
			deleted++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "cleanedCount": deleted})
}

func (m *Module) getActiveChapter(ctx context.Context) string {
	doc, err := m.fs.Collection("settings").Doc("global").Get(ctx)
	if err != nil || !doc.Exists() {
		return "4.0"
	}
	return fsutil.DefaultStr(fsutil.Str(doc.Data(), "activeChapter"), "4.0")
}

func anyStr(v any) string {
	s, _ := v.(string)
	return s
}
