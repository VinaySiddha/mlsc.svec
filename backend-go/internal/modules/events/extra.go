package events

import (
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
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// WithMailer attaches an optional SMTP mailer for reminder/feedback emails.
func (m *Module) WithMailer(mail *mailer.Client) *Module {
	m.handler.mail = mail
	return m
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	eventID := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(eventID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event ID.")
		return
	}
	var req map[string]any
	if err := httpx.DecodeJSON(w, r, &req, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid registration payload.")
		return
	}

	ctx := r.Context()
	evDoc, err := h.svc.repo.fs.Collection("events").Doc(eventID).Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "Event not found.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to load event.")
		return
	}
	evData := evDoc.Data()
	if !fsutil.Bool(evData, "registrationOpen") {
		httpx.Error(w, http.StatusBadRequest, "Registrations for this event are closed.")
		return
	}
	if deadlineStr := fsutil.ISO(evData, "registrationDeadline"); deadlineStr != "" {
		if t, err := time.Parse(time.RFC3339, deadlineStr); err == nil && time.Now().After(t) {
			httpx.Error(w, http.StatusBadRequest, "The registration deadline has passed.")
			return
		}
	}

	email := strings.TrimSpace(strings.ToLower(anyStr(req["email"])))
	name := strings.TrimSpace(anyStr(req["name"]))
	if email == "" || name == "" {
		httpx.Error(w, http.StatusBadRequest, "Name and email are required.")
		return
	}
	userID := strings.TrimSpace(anyStr(req["userId"]))

	regCol := h.svc.repo.fs.Collection("events").Doc(eventID).Collection("registrations")
	if limit := fsutil.Int(evData, "registrationLimit"); limit > 0 {
		it := regCol.Documents(ctx)
		count := 0
		for {
			_, err := it.Next()
			if err == iterator.Done {
				break
			}
			if err != nil {
				it.Stop()
				httpx.Error(w, http.StatusInternalServerError, "Failed to check capacity.")
				return
			}
			count++
		}
		it.Stop()
		if count >= limit {
			httpx.Error(w, http.StatusConflict, "Sorry, this event has reached its registration limit.")
			return
		}
	}

	dupIt := regCol.Where("email", "==", email).Limit(1).Documents(ctx)
	if _, err := dupIt.Next(); err == nil {
		dupIt.Stop()
		httpx.Error(w, http.StatusConflict, "This email is already registered for this event.")
		return
	}
	dupIt.Stop()

	if userID != "" {
		uIt := regCol.Where("userId", "==", userID).Limit(1).Documents(ctx)
		if _, err := uIt.Next(); err == nil {
			uIt.Stop()
			httpx.Error(w, http.StatusConflict, "You are already registered for this event.")
			return
		}
		uIt.Stop()
	}

	now := time.Now().UTC().Format(time.RFC3339)
	docData := map[string]any{
		"name":         name,
		"email":        email,
		"phone":        strings.TrimSpace(anyStr(req["phone"])),
		"rollNo":       strings.ToUpper(strings.TrimSpace(anyStr(req["rollNo"]))),
		"branch":       strings.TrimSpace(anyStr(req["branch"])),
		"section":      strings.TrimSpace(anyStr(req["section"])),
		"yearOfStudy":  strings.TrimSpace(anyStr(req["yearOfStudy"])),
		"checkedIn":    false,
		"registeredAt": now,
	}
	if userID != "" {
		docData["userId"] = userID
	}

	ref, _, err := regCol.Add(ctx, docData)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to register for event.")
		return
	}

	if userID != "" {
		_, _ = h.svc.repo.fs.Collection("users").Doc(userID).Collection("registeredEvents").Doc(eventID).Set(ctx, map[string]any{
			"eventId":      eventID,
			"eventTitle":   fsutil.Str(evData, "title"),
			"eventDate":    fsutil.ISO(evData, "date"),
			"registeredAt": now,
		}, firestore.MergeAll)
	}

	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": ref.ID})
}

func (h *Handler) GetRegistration(w http.ResponseWriter, r *http.Request) {
	eventID := chi.URLParam(r, "id")
	regID := chi.URLParam(r, "regId")
	if !httpx.IsValidDocID(eventID) || !httpx.IsValidDocID(regID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event or registration ID.")
		return
	}
	doc, err := h.svc.repo.fs.Collection("events").Doc(eventID).Collection("registrations").Doc(regID).Get(r.Context())
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "Registration ticket not found.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to load registration.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"success":      true,
		"registration": mapRegistration(doc.Ref.ID, doc.Data()),
	})
}

func (h *Handler) DeleteRegistration(w http.ResponseWriter, r *http.Request) {
	eventID := chi.URLParam(r, "id")
	regID := chi.URLParam(r, "regId")
	if !httpx.IsValidDocID(eventID) || !httpx.IsValidDocID(regID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event or registration ID.")
		return
	}
	ctx := r.Context()
	regRef := h.svc.repo.fs.Collection("events").Doc(eventID).Collection("registrations").Doc(regID)
	doc, err := regRef.Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "Registration not found.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to load registration.")
		return
	}
	userID := fsutil.Str(doc.Data(), "userId")
	if userID == "" {
		userID = strings.TrimSpace(r.URL.Query().Get("userId"))
	}
	if _, err := regRef.Delete(ctx); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete registration.")
		return
	}
	if userID != "" && httpx.IsValidDocID(userID) {
		_, _ = h.svc.repo.fs.Collection("users").Doc(userID).Collection("registeredEvents").Doc(eventID).Delete(ctx)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (h *Handler) SendReminders(w http.ResponseWriter, r *http.Request) {
	h.sendEventBulkEmail(w, r, "reminder")
}

func (h *Handler) SendFeedback(w http.ResponseWriter, r *http.Request) {
	h.sendEventBulkEmail(w, r, "feedback")
}

func (h *Handler) sendEventBulkEmail(w http.ResponseWriter, r *http.Request, kind string) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event ID.")
		return
	}
	if h.mail == nil || !h.mail.Configured() {
		httpx.Error(w, http.StatusServiceUnavailable, "SMTP mailer is not configured.")
		return
	}
	ev, err := h.svc.GetEvent(r.Context(), id)
	if err != nil || ev == nil {
		httpx.Error(w, http.StatusNotFound, "Event not found.")
		return
	}
	regs, err := h.svc.ListRegistrations(r.Context(), id)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load registrations.")
		return
	}
	sent, failed := 0, 0
	for _, reg := range regs {
		if reg.Email == "" {
			continue
		}
		var subject, body string
		if kind == "reminder" {
			subject = fmt.Sprintf("Reminder: %s", ev.Title)
			body = fmt.Sprintf(
				"<div style=\"font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;\"><h2>Reminder: %s</h2><p>Hi %s,</p><p>This is a friendly reminder about <strong>%s</strong> scheduled at <strong>%s</strong> (%s %s).</p></div>",
				html.EscapeString(ev.Title),
				html.EscapeString(reg.Name),
				html.EscapeString(ev.Title),
				html.EscapeString(ev.Venue),
				html.EscapeString(ev.Date),
				html.EscapeString(ev.Time),
			)
		} else {
			subject = fmt.Sprintf("Share Your Feedback: %s", ev.Title)
			link := ev.FeedbackLink
			if link == "" {
				link = "https://mlscsvec.com/events/" + ev.ID
			}
			body = fmt.Sprintf(
				"<div style=\"font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;\"><h2>Thanks for Attending %s!</h2><p>Hi %s,</p><p>We'd love your feedback: <a href=\"%s\">Submit Feedback</a></p></div>",
				html.EscapeString(ev.Title),
				html.EscapeString(reg.Name),
				html.EscapeString(link),
			)
		}
		if err := h.mail.SendHTML(reg.Email, subject, body); err != nil {
			failed++
		} else {
			sent++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "sentCount": sent, "failedCount": failed})
}

func anyStr(v any) string {
	s, _ := v.(string)
	return s
}
