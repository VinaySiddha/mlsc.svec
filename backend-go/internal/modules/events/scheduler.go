package events

import (
	"context"
	"crypto/subtle"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/fsutil"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"google.golang.org/api/iterator"
)

// istZone is India Standard Time (UTC+05:30), used for SVEC event-day comparisons.
var istZone = time.FixedZone("IST", 5*60*60+30*60)

// feedbackLookback caps auto-triggered feedback emails to events completed within 72h,
// preventing historic archived events (2023-2025) from being emailed on startup.
const feedbackLookback = 72 * time.Hour

// AutomationResult summarizes a single reminder + feedback automation sweep.
type AutomationResult struct {
	EventsChecked   int    `json:"eventsChecked"`
	RemindersSent   int    `json:"remindersSent"`
	RemindersFailed int    `json:"remindersFailed"`
	FeedbackSent    int    `json:"feedbackSent"`
	FeedbackFailed  int    `json:"feedbackFailed"`
	CheckedAt       string `json:"checkedAt"`
}

func parseEventDateIST(raw string) (time.Time, bool) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return time.Time{}, false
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
			return t.In(istZone), true
		}
	}
	return time.Time{}, false
}

// isSameISTDay reports whether eventTime falls on the same calendar date in IST as now.
func isSameISTDay(eventTime, now time.Time) bool {
	e := eventTime.In(istZone)
	n := now.In(istZone)
	return e.Year() == n.Year() && e.Month() == n.Month() && e.Day() == n.Day()
}

// isCompletedWithinWindow reports whether an event has ended (past end of its IST event day)
// and finished within the provided lookback window.
func isCompletedWithinWindow(eventTime, now time.Time, lookback time.Duration) bool {
	e := eventTime.In(istZone)
	n := now.In(istZone)
	endOfEventDay := time.Date(e.Year(), e.Month(), e.Day(), 23, 59, 59, 0, istZone)
	if n.Before(endOfEventDay) {
		return false
	}
	return n.Sub(endOfEventDay) <= lookback
}

// WithCronSecret sets the shared secret required by POST /v1/events/automation/cron.
func (m *Module) WithCronSecret(secret string) *Module {
	m.handler.cronSecret = strings.TrimSpace(secret)
	return m
}

// StartScheduler runs event-day reminders & post-event feedback checks periodically in the background.
func (m *Module) StartScheduler(ctx context.Context, interval time.Duration) {
	if interval <= 0 {
		interval = 30 * time.Minute
	}
	go func() {
		// Short initial delay so HTTP server starts accepting traffic immediately.
		select {
		case <-time.After(30 * time.Second):
		case <-ctx.Done():
			return
		}
		res := m.handler.RunAutomation(ctx, time.Now())
		slog.Info("event_automation_sweep",
			"eventsChecked", res.EventsChecked,
			"remindersSent", res.RemindersSent,
			"remindersFailed", res.RemindersFailed,
			"feedbackSent", res.FeedbackSent,
			"feedbackFailed", res.FeedbackFailed,
		)

		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		for {
			select {
			case <-ticker.C:
				r := m.handler.RunAutomation(ctx, time.Now())
				if r.RemindersSent > 0 || r.FeedbackSent > 0 || r.RemindersFailed > 0 || r.FeedbackFailed > 0 {
					slog.Info("event_automation_sweep",
						"eventsChecked", r.EventsChecked,
						"remindersSent", r.RemindersSent,
						"remindersFailed", r.RemindersFailed,
						"feedbackSent", r.FeedbackSent,
						"feedbackFailed", r.FeedbackFailed,
					)
				}
			case <-ctx.Done():
				return
			}
		}
	}()
}

// TriggerAutomationAdmin lets EventManagers manually run the automation sweep from the admin panel.
func (h *Handler) TriggerAutomationAdmin(w http.ResponseWriter, r *http.Request) {
	if h.mail == nil || !h.mail.Configured() {
		httpx.Error(w, http.StatusServiceUnavailable, "SMTP mailer is not configured.")
		return
	}
	res := h.RunAutomation(r.Context(), time.Now())
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "result": res})
}

// TriggerAutomationCron allows Google Cloud Scheduler to wake Cloud Run and trigger sweeps safely.
func (h *Handler) TriggerAutomationCron(w http.ResponseWriter, r *http.Request) {
	if h.cronSecret == "" {
		httpx.Error(w, http.StatusForbidden, "Cron endpoint is disabled (CRON_SECRET not set).")
		return
	}
	provided := strings.TrimSpace(r.Header.Get("X-Cron-Secret"))
	if subtle.ConstantTimeCompare([]byte(provided), []byte(h.cronSecret)) != 1 {
		httpx.Error(w, http.StatusForbidden, "Invalid cron secret.")
		return
	}
	if h.mail == nil || !h.mail.Configured() {
		httpx.Error(w, http.StatusServiceUnavailable, "SMTP mailer is not configured.")
		return
	}
	res := h.RunAutomation(r.Context(), time.Now())
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "result": res})
}

// RunAutomation dispatches event-day reminder emails and post-event feedback emails idempotently.
func (h *Handler) RunAutomation(ctx context.Context, now time.Time) AutomationResult {
	result := AutomationResult{CheckedAt: now.UTC().Format(time.RFC3339)}
	if h.mail == nil || !h.mail.Configured() {
		return result
	}

	it := h.svc.repo.fs.Collection("events").Documents(ctx)
	defer it.Stop()

	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			slog.Warn("event_automation_scan_error", "err", err.Error())
			break
		}
		result.EventsChecked++
		evData := doc.Data()
		eventID := doc.Ref.ID
		evTime, ok := parseEventDateIST(fsutil.ISO(evData, "date"))
		if !ok {
			continue
		}

		// 1. Automatic event-day reminder emails (IST calendar day match)
		if isSameISTDay(evTime, now) && fsutil.Str(evData, "reminderAutoSentAt") == "" {
			sent, failed := h.dispatchPendingEventEmails(ctx, eventID, evData, "reminder", now)
			result.RemindersSent += sent
			result.RemindersFailed += failed
			if failed == 0 {
				_, _ = doc.Ref.Set(ctx, map[string]any{
					"reminderAutoSentAt": now.UTC().Format(time.RFC3339),
				}, firestore.MergeAll)
			}
		}

		// 2. Automatic post-event feedback emails (completed within last 72h)
		if isCompletedWithinWindow(evTime, now, feedbackLookback) && fsutil.Str(evData, "feedbackAutoSentAt") == "" {
			sent, failed := h.dispatchPendingEventEmails(ctx, eventID, evData, "feedback", now)
			result.FeedbackSent += sent
			result.FeedbackFailed += failed
			if failed == 0 {
				_, _ = doc.Ref.Set(ctx, map[string]any{
					"feedbackAutoSentAt": now.UTC().Format(time.RFC3339),
				}, firestore.MergeAll)
			}
		}
	}
	return result
}

func (h *Handler) dispatchPendingEventEmails(
	ctx context.Context,
	eventID string,
	evData map[string]any,
	kind string,
	now time.Time,
) (sent, failed int) {
	flagField := "reminderSent"
	timeField := "reminderSentAt"
	if kind == "feedback" {
		flagField = "feedbackSent"
		timeField = "feedbackSentAt"
	}

	evTitle := fsutil.DefaultStr(fsutil.Str(evData, "title"), "MLSC Event")
	evDate := fsutil.ISO(evData, "date")
	evTime := fsutil.Str(evData, "time")
	evVenue := fsutil.Str(evData, "venue")
	eventURL := fsutil.DefaultStr(fsutil.Str(evData, "eventLink"), "https://mlscsvec.com/events/"+eventID)
	feedbackURL := fsutil.DefaultStr(fsutil.Str(evData, "feedbackLink"), "https://mlscsvec.com/events/"+eventID)
	nowISO := now.UTC().Format(time.RFC3339)

	regCol := h.svc.repo.fs.Collection("events").Doc(eventID).Collection("registrations")
	it := regCol.Documents(ctx)
	defer it.Stop()

	for {
		regDoc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			slog.Warn("event_automation_regs_error", "eventId", eventID, "err", err.Error())
			break
		}
		d := regDoc.Data()
		if fsutil.Bool(d, flagField) {
			continue
		}
		email := strings.TrimSpace(fsutil.Str(d, "email"))
		if email == "" {
			continue
		}
		name := fsutil.DefaultStr(fsutil.Str(d, "name"), "Participant")

		var subject, body string
		if kind == "reminder" {
			subject, body = mailer.EventReminderEmail(name, evTitle, evDate, evTime, evVenue, eventURL)
		} else {
			subject, body = mailer.EventFeedbackEmail(name, evTitle, feedbackURL)
		}

		if err := h.mail.SendHTML(email, subject, body); err != nil {
			failed++
			slog.Warn("event_automation_email_failed", "kind", kind, "eventId", eventID, "regId", regDoc.Ref.ID, "err", err.Error())
			continue
		}
		sent++
		_, _ = regDoc.Ref.Update(ctx, []firestore.Update{
			{Path: flagField, Value: true},
			{Path: timeField, Value: nowISO},
		})
	}
	return sent, failed
}
