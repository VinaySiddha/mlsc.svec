package events

import (
	"net/http"
	"strings"

	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/go-chi/chi/v5"
)

type Handler struct {
	svc        *Service
	mail       *mailer.Client
	cronSecret string
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

func (h *Handler) ListPublic(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "public, max-age=60, s-maxage=300")
	evts, err := h.svc.ListEvents(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load events.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"events": evts})
}

func (h *Handler) GetPublic(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event ID.")
		return
	}
	ev, err := h.svc.GetEvent(r.Context(), id)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load event.")
		return
	}
	if ev == nil {
		httpx.Error(w, http.StatusNotFound, "Event not found.")
		return
	}
	w.Header().Set("Cache-Control", "public, max-age=60, s-maxage=120")
	httpx.JSON(w, http.StatusOK, map[string]any{"event": ev})
}

func (h *Handler) ListAdminWithStats(w http.ResponseWriter, r *http.Request) {
	evts, err := h.svc.ListEventsWithStats(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load events with stats.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"events": evts})
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	var req UpsertEventRequest
	if err := httpx.DecodeJSON(w, r, &req, 64<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid event payload.")
		return
	}
	if len(strings.TrimSpace(req.Title)) < 3 || strings.TrimSpace(req.Venue) == "" || strings.TrimSpace(req.Date) == "" {
		httpx.Error(w, http.StatusBadRequest, "Title (3+ chars), date, and venue are required.")
		return
	}
	id, err := h.svc.CreateEvent(r.Context(), req)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to create event.")
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{"success": true, "id": id})
}

func (h *Handler) Update(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event ID.")
		return
	}
	var req UpsertEventRequest
	if err := httpx.DecodeJSON(w, r, &req, 64<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid event payload.")
		return
	}
	if len(strings.TrimSpace(req.Title)) < 3 {
		httpx.Error(w, http.StatusBadRequest, "Title must be at least 3 characters.")
		return
	}
	if err := h.svc.UpdateEvent(r.Context(), id, req); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update event.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "id": id})
}

func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event ID.")
		return
	}
	if err := h.svc.DeleteEvent(r.Context(), id); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to delete event.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (h *Handler) ListRegistrations(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event ID.")
		return
	}
	regs, err := h.svc.ListRegistrations(r.Context(), id)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load registrations.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"registrations": regs})
}

func (h *Handler) UpdateCheckIn(w http.ResponseWriter, r *http.Request) {
	eventID := chi.URLParam(r, "id")
	regID := chi.URLParam(r, "regId")
	if !httpx.IsValidDocID(eventID) || !httpx.IsValidDocID(regID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event or registration ID.")
		return
	}
	var req CheckInRequest
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid JSON payload.")
		return
	}
	at, err := h.svc.SetCheckIn(r.Context(), eventID, regID, req.CheckedIn)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update check-in status.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"success":     true,
		"checkedIn":   req.CheckedIn,
		"checkedInAt": at,
	})
}

func (h *Handler) ExportRegistrations(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event ID.")
		return
	}
	format := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("format")))
	if format == "" {
		format = "xlsx"
	}
	if format != "xlsx" && format != "csv" {
		httpx.Error(w, http.StatusBadRequest, "Unsupported format. Use xlsx or csv.")
		return
	}
	ev, err := h.svc.GetEvent(r.Context(), id)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load event.")
		return
	}
	if ev == nil {
		httpx.Error(w, http.StatusNotFound, "Event not found.")
		return
	}
	regs, err := h.svc.ListRegistrations(r.Context(), id)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load registrations.")
		return
	}

	if format == "csv" {
		data, err := BuildRegistrationsCSV(regs)
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to generate CSV.")
			return
		}
		filename := ExportFilename(ev.Title, "csv")
		w.Header().Set("Content-Type", "text/csv; charset=utf-8")
		w.Header().Set("Content-Disposition", `attachment; filename="`+filename+`"`)
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(data)
		return
	}

	data, err := BuildRegistrationsXLSX(*ev, regs)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to generate Excel workbook.")
		return
	}
	filename := ExportFilename(ev.Title, "xlsx")
	w.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	w.Header().Set("Content-Disposition", `attachment; filename="`+filename+`"`)
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}
