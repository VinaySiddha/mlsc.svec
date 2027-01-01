package operations

import (
	"context"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"google.golang.org/api/iterator"
)

// UnifiedLogEntry is a normalized, classified operational event across Firestore collections.
type UnifiedLogEntry struct {
	ID        string         `json:"id"`
	Source    string         `json:"source"`
	Category  string         `json:"category"`
	Severity  string         `json:"severity"`
	Title     string         `json:"title"`
	Details   string         `json:"details,omitempty"`
	Actor     string         `json:"actor,omitempty"`
	Email     string         `json:"email,omitempty"`
	Status    string         `json:"status,omitempty"`
	Timestamp string         `json:"timestamp"`
	Meta      map[string]any `json:"meta,omitempty"`
	sortTime  time.Time
}

func (m *Module) listUnifiedLogs(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	qCategory := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("category")))
	qSeverity := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("severity")))
	qSearch := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("search")))

	limitNum := 250
	if raw := r.URL.Query().Get("limit"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 {
			if n > 500 {
				n = 500
			}
			limitNum = n
		}
	}

	type sourceSpec struct {
		col   string
		limit int
		mapFn func(id string, d map[string]any) UnifiedLogEntry
	}

	sources := []sourceSpec{
		{col: "systemLogs", limit: 250, mapFn: mapSystemLog},
		{col: "bugReports", limit: 100, mapFn: mapBugLog},
		{col: "communityReports", limit: 100, mapFn: mapModerationLog},
		{col: "contactMessages", limit: 100, mapFn: mapContactLog},
		{col: "contributions", limit: 100, mapFn: mapContributorLog},
		{col: "pullRequests", limit: 100, mapFn: mapPRLog},
		{col: "serviceRequests", limit: 100, mapFn: mapServiceLog},
	}

	all := make([]UnifiedLogEntry, 0, 256)
	counts := map[string]int{
		"total":         0,
		"error":         0,
		"warning":       0,
		"activity":      0,
		"auth":          0,
		"events":        0,
		"applications":  0,
		"team":          0,
		"payments":      0,
		"email":         0,
		"bugs":          0,
		"moderation":    0,
		"contacts":      0,
		"contributors":  0,
		"pull_requests": 0,
		"services":      0,
	}

	for _, src := range sources {
		docs, err := m.fetchRaw(ctx, src.col, src.limit)
		if err != nil {
			continue
		}
		for _, pair := range docs {
			entry := src.mapFn(pair.id, pair.data)
			entry.sortTime = parseAnyTimestamp(entry.Timestamp)
			if !entry.sortTime.IsZero() {
				entry.Timestamp = entry.sortTime.UTC().Format(time.RFC3339)
			}
			counts["total"]++
			counts[entry.Category]++
			if entry.Severity == "error" && entry.Category != "error" {
				counts["error"]++
			}
			if entry.Severity == "warning" {
				counts["warning"]++
			}
			all = append(all, entry)
		}
	}

	sort.SliceStable(all, func(i, j int) bool {
		return all[i].sortTime.After(all[j].sortTime)
	})

	filtered := make([]UnifiedLogEntry, 0, len(all))
	for _, entry := range all {
		if qCategory != "" && qCategory != "all" {
			if qCategory == "error" {
				if entry.Category != "error" && entry.Severity != "error" {
					continue
				}
			} else if entry.Category != qCategory {
				continue
			}
		}
		if qSeverity != "" && qSeverity != "all" && entry.Severity != qSeverity {
			continue
		}
		if qSearch != "" {
			hay := strings.ToLower(strings.Join([]string{
				entry.ID,
				entry.Source,
				entry.Category,
				entry.Title,
				entry.Details,
				entry.Actor,
				entry.Email,
				entry.Status,
			}, " "))
			if !strings.Contains(hay, qSearch) {
				continue
			}
		}
		filtered = append(filtered, entry)
		if len(filtered) >= limitNum {
			break
		}
	}

	httpx.JSON(w, http.StatusOK, map[string]any{
		"logs":        filtered,
		"counts":      counts,
		"totalMatch":  len(filtered),
		"generatedAt": time.Now().UTC().Format(time.RFC3339),
	})
}

type rawDoc struct {
	id   string
	data map[string]any
}

func (m *Module) fetchRaw(ctx context.Context, col string, limit int) ([]rawDoc, error) {
	it := m.fs.Collection(col).Limit(limit).Documents(ctx)
	defer it.Stop()
	out := make([]rawDoc, 0, 32)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, err
		}
		out = append(out, rawDoc{id: doc.Ref.ID, data: doc.Data()})
	}
	return out, nil
}

func strField(d map[string]any, keys ...string) string {
	for _, k := range keys {
		if v, ok := d[k].(string); ok && strings.TrimSpace(v) != "" {
			return strings.TrimSpace(v)
		}
	}
	return ""
}

func classifySystemLog(logType, title, details string) (category, severity string) {
	hay := strings.ToLower(title + " " + details)
	if logType == "error" || strings.Contains(hay, "failed") || strings.Contains(hay, "error") || strings.Contains(hay, "exception") || strings.Contains(hay, "panic") {
		severity = "error"
	} else if strings.Contains(hay, "warn") || strings.Contains(hay, "denied") || strings.Contains(hay, "unauthorized") || strings.Contains(hay, "forbidden") {
		severity = "warning"
	} else {
		severity = "info"
	}

	switch {
	case strings.Contains(hay, "login") || strings.Contains(hay, "logout") || strings.Contains(hay, "auth") || strings.Contains(hay, "session") || strings.Contains(hay, "role") || strings.Contains(hay, "unauthorized") || strings.Contains(hay, "forbidden"):
		category = "auth"
	case strings.Contains(hay, "payment") || strings.Contains(hay, "donation") || strings.Contains(hay, "cashfree") || strings.Contains(hay, "upi") || strings.Contains(hay, "refund") || strings.Contains(hay, "ats"):
		category = "payments"
	case strings.Contains(hay, "team") || strings.Contains(hay, "category") || strings.Contains(hay, "member"):
		category = "team"
	case strings.Contains(hay, "event") || strings.Contains(hay, "registration") || strings.Contains(hay, "attendee"):
		category = "events"
	case strings.Contains(hay, "application") || strings.Contains(hay, "candidate") || strings.Contains(hay, "interview") || strings.Contains(hay, "hiring") || strings.Contains(hay, "hired"):
		category = "applications"
	case strings.Contains(hay, "email") || strings.Contains(hay, "mail") || strings.Contains(hay, "smtp") || strings.Contains(hay, "invite") || strings.Contains(hay, "onboard"):
		category = "email"
	case logType == "error" || severity == "error":
		category = "error"
	default:
		category = "activity"
	}
	return category, severity
}

func mapSystemLog(id string, d map[string]any) UnifiedLogEntry {
	logType := strings.ToLower(strField(d, "type"))
	if logType == "" {
		logType = "activity"
	}
	title := strField(d, "message", "title")
	if title == "" {
		title = "System event"
	}
	details := strField(d, "details")
	cat, sev := classifySystemLog(logType, title, details)

	var meta map[string]any
	if raw, ok := d["meta"].(map[string]any); ok {
		meta = raw
	}
	return UnifiedLogEntry{
		ID:        id,
		Source:    "systemLogs",
		Category:  cat,
		Severity:  sev,
		Title:     title,
		Details:   details,
		Actor:     strField(d, "userName", "userId"),
		Email:     strField(d, "userEmail"),
		Status:    logType,
		Timestamp: extractTimestampString(d, "timestamp", "createdAt", "updatedAt"),
		Meta:      meta,
	}
}

func mapBugLog(id string, d map[string]any) UnifiedLogEntry {
	st := strings.ToLower(strField(d, "status"))
	if st == "" {
		st = "open"
	}
	sev := "warning"
	if strings.EqualFold(strField(d, "severity"), "high") || strings.EqualFold(strField(d, "severity"), "critical") {
		sev = "error"
	} else if st == "resolved" {
		sev = "info"
	}
	return UnifiedLogEntry{
		ID:        id,
		Source:    "bugReports",
		Category:  "bugs",
		Severity:  sev,
		Title:     firstNonEmpty(strField(d, "title"), "Bug report"),
		Details:   strField(d, "description"),
		Actor:     strField(d, "userName", "userId"),
		Email:     strField(d, "userEmail"),
		Status:    st,
		Timestamp: extractTimestampString(d, "createdAt", "updatedAt", "timestamp"),
	}
}

func mapModerationLog(id string, d map[string]any) UnifiedLogEntry {
	resolved, _ := d["resolved"].(bool)
	st := "open"
	sev := "warning"
	if resolved {
		st = "resolved"
		sev = "info"
	}
	contentType := firstNonEmpty(strField(d, "contentType"), "content")
	return UnifiedLogEntry{
		ID:        id,
		Source:    "communityReports",
		Category:  "moderation",
		Severity:  sev,
		Title:     "Flagged " + contentType,
		Details:   strField(d, "reason"),
		Actor:     strField(d, "reporterName", "reporterId"),
		Status:    st,
		Timestamp: extractTimestampString(d, "createdAt", "timestamp"),
	}
}

func mapContactLog(id string, d map[string]any) UnifiedLogEntry {
	return UnifiedLogEntry{
		ID:        id,
		Source:    "contactMessages",
		Category:  "contacts",
		Severity:  "info",
		Title:     firstNonEmpty(strField(d, "subject"), "Contact message"),
		Details:   strField(d, "message"),
		Actor:     strField(d, "name"),
		Email:     strField(d, "email"),
		Status:    firstNonEmpty(strField(d, "status"), "open"),
		Timestamp: extractTimestampString(d, "createdAt", "timestamp"),
	}
}

func mapContributorLog(id string, d map[string]any) UnifiedLogEntry {
	return UnifiedLogEntry{
		ID:        id,
		Source:    "contributions",
		Category:  "contributors",
		Severity:  "info",
		Title:     "Contributor application: " + firstNonEmpty(strField(d, "department"), "General"),
		Details:   firstNonEmpty(strField(d, "skills"), strField(d, "message")),
		Actor:     strField(d, "name"),
		Email:     strField(d, "email"),
		Status:    firstNonEmpty(strField(d, "status"), "pending"),
		Timestamp: extractTimestampString(d, "createdAt", "timestamp"),
	}
}

func mapPRLog(id string, d map[string]any) UnifiedLogEntry {
	return UnifiedLogEntry{
		ID:        id,
		Source:    "pullRequests",
		Category:  "pull_requests",
		Severity:  "info",
		Title:     firstNonEmpty(strField(d, "title"), "Pull request submission"),
		Details:   firstNonEmpty(strField(d, "prLink"), strField(d, "description")),
		Actor:     strField(d, "name"),
		Email:     strField(d, "email"),
		Status:    firstNonEmpty(strField(d, "status"), "pending"),
		Timestamp: extractTimestampString(d, "createdAt", "mergedAt", "timestamp"),
	}
}

func mapServiceLog(id string, d map[string]any) UnifiedLogEntry {
	return UnifiedLogEntry{
		ID:        id,
		Source:    "serviceRequests",
		Category:  "services",
		Severity:  "info",
		Title:     "Service request: " + firstNonEmpty(strField(d, "serviceType"), "General"),
		Details:   strField(d, "description"),
		Actor:     strField(d, "userName"),
		Email:     strField(d, "userEmail"),
		Status:    firstNonEmpty(strField(d, "status"), "open"),
		Timestamp: extractTimestampString(d, "createdAt", "timestamp"),
	}
}

func firstNonEmpty(a, b string) string {
	if a != "" {
		return a
	}
	return b
}

func extractTimestampString(d map[string]any, keys ...string) string {
	for _, k := range keys {
		switch v := d[k].(type) {
		case string:
			if strings.TrimSpace(v) != "" {
				return strings.TrimSpace(v)
			}
		case time.Time:
			return v.UTC().Format(time.RFC3339)
		}
	}
	return ""
}

func parseAnyTimestamp(s string) time.Time {
	s = strings.TrimSpace(s)
	if s == "" {
		return time.Time{}
	}
	layouts := []string{
		time.RFC3339Nano,
		time.RFC3339,
		"2006-01-02T15:04:05.000Z",
		"2006-01-02 15:04:05",
		"2006-01-02",
	}
	for _, layout := range layouts {
		if t, err := time.Parse(layout, s); err == nil {
			return t
		}
	}
	return time.Time{}
}
