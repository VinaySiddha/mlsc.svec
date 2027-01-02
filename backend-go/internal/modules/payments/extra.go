package payments

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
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

var nonDigit = regexp.MustCompile(`\D+`)
var rollNoRegex = regexp.MustCompile(`^[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{4}$`)

// WithMailer attaches an optional SMTP mailer for payment receipts/approvals.
func (m *Module) WithMailer(mail *mailer.Client) *Module {
	m.mail = mail
	return m
}

func cleanPhone(raw string) string {
	digits := nonDigit.ReplaceAllString(raw, "")
	if len(digits) < 10 {
		return "9999999999"
	}
	if len(digits) > 10 {
		return digits[len(digits)-10:]
	}
	return digits
}

func (m *Module) getGatewaySettings(w http.ResponseWriter, r *http.Request) {
	doc, err := m.fs.Collection("settings").Doc("payment_gateways").Get(r.Context())
	if err == nil && doc.Exists() {
		httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "settings": doc.Data()})
		return
	}
	def := map[string]any{
		"cashfree": map[string]any{"enabled": true, "message": "Secure Online Payments"},
		"mlscPay":  map[string]any{"enabled": false, "message": "Manual UPI / QR Transfer"},
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "settings": def})
}

func (m *Module) updateGatewaySettings(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	if err := httpx.DecodeJSON(w, r, &body, 8192); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid gateway settings payload.")
		return
	}
	if _, err := m.fs.Collection("settings").Doc("payment_gateways").Set(r.Context(), body); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update gateway settings.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) createDonationAndCFOrder(w http.ResponseWriter, r *http.Request) {
	if m.cf.AppID == "" || m.cf.SecretKey == "" {
		httpx.Error(w, http.StatusServiceUnavailable, "Online payment gateway is not configured.")
		return
	}
	var req struct {
		Amount        float64 `json:"amount"`
		CustomerName  string  `json:"customerName"`
		CustomerEmail string  `json:"customerEmail"`
		CustomerPhone string  `json:"customerPhone"`
		OriginURL     string  `json:"originUrl"`
		Purpose       string  `json:"purpose"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 16<<10); err != nil || req.Amount <= 0 || req.CustomerEmail == "" || req.CustomerName == "" {
		httpx.Error(w, http.StatusBadRequest, "Valid amount, customerName, and customerEmail are required.")
		return
	}
	orderID := fmt.Sprintf("order_mlsc_%d", time.Now().UnixMilli())
	phone := cleanPhone(req.CustomerPhone)
	returnURL := fmt.Sprintf("%s/donate/status?order_id={order_id}", strings.TrimRight(req.OriginURL, "/"))
	if strings.EqualFold(m.cf.Env, "production") && strings.HasPrefix(returnURL, "http://") {
		returnURL = "https://mlscsvec.com/donate/status?order_id={order_id}"
	}
	cfRes, err := m.callCashfreeCreateOrder(r, orderID, req.Amount, req.CustomerName, req.CustomerEmail, phone, returnURL)
	if err != nil {
		httpx.Error(w, http.StatusBadGateway, err.Error())
		return
	}
	_, _ = m.fs.Collection("donations").Doc(orderID).Set(r.Context(), map[string]any{
		"orderId":       orderID,
		"amount":        req.Amount,
		"currency":      "INR",
		"customerName":  req.CustomerName,
		"customerEmail": req.CustomerEmail,
		"customerPhone": phone,
		"status":        "PENDING",
		"createdAt":     time.Now().UTC().Format(time.RFC3339),
		"cfOrderId":     cfRes["cf_order_id"],
		"isMock":        false,
		"purpose":       req.Purpose,
	})
	httpx.JSON(w, http.StatusCreated, map[string]any{
		"success":          true,
		"isMock":           false,
		"orderId":          orderID,
		"paymentSessionId": cfRes["payment_session_id"],
		"mode":             m.cf.Env,
	})
}

func (m *Module) initiateMLSCPayment(w http.ResponseWriter, r *http.Request) {
	if m.cf.AppID == "" || m.cf.SecretKey == "" {
		httpx.Error(w, http.StatusServiceUnavailable, "Online payment gateway is not configured.")
		return
	}
	var req struct {
		Amount           float64        `json:"amount"`
		CustomerName     string         `json:"customerName"`
		CustomerEmail    string         `json:"customerEmail"`
		CustomerPhone    string         `json:"customerPhone"`
		Purpose          string         `json:"purpose"`
		OriginURL        string         `json:"originUrl"`
		Type             string         `json:"type"`
		EventID          string         `json:"eventId"`
		RegistrationData map[string]any `json:"registrationData"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 32<<10); err != nil || req.Amount <= 0 || req.CustomerEmail == "" {
		httpx.Error(w, http.StatusBadRequest, "Valid amount and customer details are required.")
		return
	}
	orderID := fmt.Sprintf("mlsc_pay_%d", time.Now().UnixMilli())
	phone := cleanPhone(req.CustomerPhone)
	returnURL := fmt.Sprintf("%s/mlsc-pay/status?order_id={order_id}", strings.TrimRight(req.OriginURL, "/"))
	if strings.EqualFold(m.cf.Env, "production") && strings.HasPrefix(returnURL, "http://") {
		returnURL = "https://mlscsvec.com/mlsc-pay/status?order_id={order_id}"
	}
	cfRes, err := m.callCashfreeCreateOrder(r, orderID, req.Amount, req.CustomerName, req.CustomerEmail, phone, returnURL)
	if err != nil {
		httpx.Error(w, http.StatusBadGateway, err.Error())
		return
	}
	now := time.Now().UTC().Format(time.RFC3339)
	payType := req.Type
	if payType == "" {
		payType = "donation"
	}
	_, _ = m.fs.Collection("mlsc_payments").Doc(orderID).Set(r.Context(), map[string]any{
		"orderId":          orderID,
		"amount":           req.Amount,
		"currency":         "INR",
		"customerName":     req.CustomerName,
		"customerEmail":    req.CustomerEmail,
		"customerPhone":    phone,
		"purpose":          req.Purpose,
		"status":           "PENDING",
		"createdAt":        now,
		"updatedAt":        now,
		"isMock":           false,
		"cfOrderId":        cfRes["cf_order_id"],
		"type":             payType,
		"eventId":          req.EventID,
		"registrationData": req.RegistrationData,
	})
	httpx.JSON(w, http.StatusCreated, map[string]any{
		"success":          true,
		"orderId":          orderID,
		"amount":           req.Amount,
		"isMock":           false,
		"paymentSessionId": cfRes["payment_session_id"],
		"mode":             m.cf.Env,
	})
}

func (m *Module) submitManualPayment(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Amount           float64        `json:"amount"`
		CustomerName     string         `json:"customerName"`
		CustomerEmail    string         `json:"customerEmail"`
		CustomerPhone    string         `json:"customerPhone"`
		Purpose          string         `json:"purpose"`
		UTR              string         `json:"utr"`
		Type             string         `json:"type"`
		EventID          string         `json:"eventId"`
		RegistrationData map[string]any `json:"registrationData"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 32<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid manual payment payload.")
		return
	}
	utr := strings.TrimSpace(req.UTR)
	if req.Amount <= 0 || len(utr) < 6 {
		httpx.Error(w, http.StatusBadRequest, "Valid amount and UTR (6+ chars) are required.")
		return
	}
	orderID := fmt.Sprintf("mlsc_manual_%d", time.Now().UnixMilli())
	now := time.Now().UTC().Format(time.RFC3339)
	_, err := m.fs.Collection("mlsc_payments").Doc(orderID).Set(r.Context(), map[string]any{
		"orderId":          orderID,
		"amount":           req.Amount,
		"currency":         "INR",
		"customerName":     req.CustomerName,
		"customerEmail":    req.CustomerEmail,
		"customerPhone":    req.CustomerPhone,
		"purpose":          req.Purpose,
		"status":           "PENDING_APPROVAL",
		"paymentMethod":    "mlsc_pay",
		"utr":              utr,
		"type":             req.Type,
		"eventId":          req.EventID,
		"registrationData": req.RegistrationData,
		"createdAt":        now,
		"updatedAt":        now,
		"isMock":           false,
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to save manual payment.")
		return
	}
	if m.mail != nil && m.mail.Configured() && req.CustomerEmail != "" {
		subj, body := mailer.PaymentPendingEmail(req.CustomerName, orderID, utr, req.Purpose, req.Amount)
		_ = m.mail.SendHTML(req.CustomerEmail, subj, body)
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{
		"success": true,
		"orderId": orderID,
		"amount":  req.Amount,
		"status":  "PENDING_APPROVAL",
	})
}

func (m *Module) approveMLSCPayment(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "orderId")
	if !httpx.IsValidDocID(orderID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid order ID.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("mlsc_payments").Doc(orderID)
	doc, err := ref.Get(ctx)
	if err != nil {
		if status.Code(err) == codes.NotFound {
			httpx.Error(w, http.StatusNotFound, "Payment record not found.")
			return
		}
		httpx.Error(w, http.StatusInternalServerError, "Failed to load payment.")
		return
	}
	d := doc.Data()
	st := fsutil.Str(d, "status")
	if st != "PENDING_APPROVAL" && st != "PENDING" {
		httpx.Error(w, http.StatusBadRequest, "Only pending transactions can be approved.")
		return
	}
	txnID := fmt.Sprintf("txn_manual_%d", time.Now().UnixMilli())
	now := time.Now().UTC().Format(time.RFC3339)

	if fsutil.Str(d, "type") == "event" {
		eventID := fsutil.Str(d, "eventId")
		if regData, ok := d["registrationData"].(map[string]any); ok && eventID != "" {
			regData["registeredAt"] = now
			regData["orderId"] = orderID
			regData["paymentStatus"] = "PAID"
			regData["amountPaid"] = d["amount"]
			_, _, _ = m.fs.Collection("events").Doc(eventID).Collection("registrations").Add(ctx, regData)
		}
	}

	_, err = ref.Update(ctx, []firestore.Update{
		{Path: "status", Value: "PAID"},
		{Path: "transactionId", Value: txnID},
		{Path: "paymentDetails", Value: map[string]any{"processedAt": now, "utr": fsutil.Str(d, "utr")}},
		{Path: "updatedAt", Value: now},
	})
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to approve payment.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		if email := fsutil.Str(d, "customerEmail"); email != "" {
			amt, _ := d["amount"].(float64)
			subj, body := mailer.PaymentApprovedEmail(fsutil.Str(d, "customerName"), orderID, txnID, fsutil.Str(d, "purpose"), amt)
			_ = m.mail.SendHTML(email, subj, body)
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "transactionId": txnID})
}

func (m *Module) rejectMLSCPayment(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "orderId")
	if !httpx.IsValidDocID(orderID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid order ID.")
		return
	}
	var req struct {
		Reason string `json:"reason"`
	}
	_ = httpx.DecodeJSON(w, r, &req, 4096)
	reason := strings.TrimSpace(req.Reason)
	if reason == "" {
		reason = "UTR reference number could not be matched with any bank statement credits."
	}
	ctx := r.Context()
	ref := m.fs.Collection("mlsc_payments").Doc(orderID)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Payment record not found.")
		return
	}
	if _, err := ref.Update(ctx, []firestore.Update{
		{Path: "status", Value: "FAILED"},
		{Path: "rejectionReason", Value: reason},
		{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to reject payment.")
		return
	}
	if m.mail != nil && m.mail.Configured() {
		d := doc.Data()
		if email := fsutil.Str(d, "customerEmail"); email != "" {
			subj, body := mailer.PaymentRejectedEmail(fsutil.Str(d, "customerName"), orderID, reason)
			_ = m.mail.SendHTML(email, subj, body)
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) refundMLSCPayment(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "orderId")
	if !httpx.IsValidDocID(orderID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid order ID.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("mlsc_payments").Doc(orderID)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Payment record not found.")
		return
	}
	d := doc.Data()
	if fsutil.Str(d, "status") != "PAID" {
		httpx.Error(w, http.StatusBadRequest, "Only PAID transactions can be refunded.")
		return
	}
	refundID := fmt.Sprintf("ref_%d", time.Now().UnixMilli())
	now := time.Now().UTC().Format(time.RFC3339)
	update := map[string]any{
		"status":        "REFUNDED",
		"refundDetails": map[string]any{"refundId": refundID, "refundedAt": now},
		"updatedAt":     now,
	}
	if _, err := ref.Set(ctx, update, firestore.MergeAll); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to refund payment.")
		return
	}
	for k, v := range update {
		d[k] = v
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "payment": d})
}

func (m *Module) listMLSCPayments(w http.ResponseWriter, r *http.Request) {
	user, ok := middleware.UserFromContext(r.Context())
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "Unauthorized.")
		return
	}
	isFullAdmin := user.Role == roles.SuperAdmin || user.Role == roles.Admin
	email := strings.TrimSpace(r.URL.Query().Get("email"))
	if !isFullAdmin {
		if user.Email == "" {
			httpx.Error(w, http.StatusForbidden, "Forbidden.")
			return
		}
		email = user.Email
	}
	it := m.fs.Collection("mlsc_payments").Limit(300).Documents(r.Context())
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			httpx.Error(w, http.StatusInternalServerError, "Failed to retrieve payments.")
			return
		}
		d := doc.Data()
		if email != "" && !strings.EqualFold(fsutil.Str(d, "customerEmail"), email) {
			continue
		}
		out = append(out, d)
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "payments": out})
}

func (m *Module) verifyMLSCPayment(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "orderId")
	if !httpx.IsValidDocID(orderID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid order ID.")
		return
	}
	ctx := r.Context()
	ref := m.fs.Collection("mlsc_payments").Doc(orderID)
	doc, err := ref.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Payment record not found.")
		return
	}
	d := doc.Data()
	if fsutil.Str(d, "status") == "PENDING" && fsutil.Str(d, "paymentMethod") != "mlsc_pay" && m.cf.AppID != "" && m.cf.SecretKey != "" {
		cfData, err := m.callCashfreeGetOrder(r, orderID)
		if err == nil {
			cfStatus, _ := cfData["order_status"].(string)
			newStatus := "PENDING"
			if cfStatus == "PAID" {
				newStatus = "PAID"
			} else if cfStatus != "ACTIVE" {
				newStatus = "FAILED"
			}
			if newStatus != "PENDING" {
				now := time.Now().UTC().Format(time.RFC3339)
				_, _ = ref.Update(ctx, []firestore.Update{
					{Path: "status", Value: newStatus},
					{Path: "cfStatusData", Value: cfData},
					{Path: "updatedAt", Value: now},
				})
				d["status"] = newStatus
				d["updatedAt"] = now
			}
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true, "status": fsutil.Str(d, "status"), "payment": d})
}

func (m *Module) createEventOrder(w http.ResponseWriter, r *http.Request) {
	if m.cf.AppID == "" || m.cf.SecretKey == "" {
		httpx.Error(w, http.StatusServiceUnavailable, "Online payment gateway is not configured.")
		return
	}
	var req struct {
		EventID          string         `json:"eventId"`
		UserID           string         `json:"userId"`
		RegistrationData map[string]any `json:"registrationData"`
		OriginURL        string         `json:"originUrl"`
	}
	if err := httpx.DecodeJSON(w, r, &req, 32<<10); err != nil || !httpx.IsValidDocID(req.EventID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid event order payload.")
		return
	}
	ctx := r.Context()
	evDoc, err := m.fs.Collection("events").Doc(req.EventID).Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Event not found.")
		return
	}
	ev := evDoc.Data()
	if !fsutil.Bool(ev, "registrationOpen") {
		httpx.Error(w, http.StatusBadRequest, "Registrations for this event are closed.")
		return
	}
	amount := float64(fsutil.Int(ev, "registrationFee"))
	if amount <= 0 {
		httpx.Error(w, http.StatusBadRequest, "Invalid registration fee. Use standard registration instead.")
		return
	}
	orderID := fmt.Sprintf("order_event_%d", time.Now().UnixMilli())
	name, _ := req.RegistrationData["name"].(string)
	email, _ := req.RegistrationData["email"].(string)
	rollNoRaw, _ := req.RegistrationData["rollNo"].(string)
	rollNo := strings.ToUpper(strings.TrimSpace(rollNoRaw))
	if !rollNoRegex.MatchString(rollNo) {
		httpx.Error(w, http.StatusBadRequest, "Invalid roll number. Use format 22A81A4344 (2 digits, 1 letter, 2 digits, 1 letter, 4 digits).")
		return
	}
	req.RegistrationData["rollNo"] = rollNo
	phoneRaw, _ := req.RegistrationData["phone"].(string)
	phone := cleanPhone(phoneRaw)
	returnURL := fmt.Sprintf("%s/donate/status?order_id=%s", strings.TrimRight(req.OriginURL, "/"), orderID)
	if strings.EqualFold(m.cf.Env, "production") && strings.HasPrefix(returnURL, "http://") {
		returnURL = "https://mlscsvec.com/donate/status?order_id=" + orderID
	}

	_, _ = m.fs.Collection("pendingEventRegistrations").Doc(orderID).Set(ctx, map[string]any{
		"orderId":          orderID,
		"eventId":          req.EventID,
		"userId":           req.UserID,
		"registrationData": req.RegistrationData,
		"amount":           amount,
		"status":           "PENDING",
		"createdAt":        time.Now().UTC().Format(time.RFC3339),
	})

	cfRes, err := m.callCashfreeCreateOrder(r, orderID, amount, name, email, phone, returnURL)
	if err != nil {
		httpx.Error(w, http.StatusBadGateway, err.Error())
		return
	}
	httpx.JSON(w, http.StatusCreated, map[string]any{
		"success":          true,
		"isMock":           false,
		"orderId":          orderID,
		"paymentSessionId": cfRes["payment_session_id"],
		"mode":             m.cf.Env,
	})
}

func (m *Module) verifyEventOrder(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "orderId")
	if !httpx.IsValidDocID(orderID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid order ID.")
		return
	}
	ctx := r.Context()
	pendingRef := m.fs.Collection("pendingEventRegistrations").Doc(orderID)
	doc, err := pendingRef.Get(ctx)
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Pending registration not found.")
		return
	}
	p := doc.Data()
	regData, _ := p["registrationData"].(map[string]any)
	name, _ := regData["name"].(string)
	email, _ := regData["email"].(string)
	if fsutil.Str(p, "status") == "COMPLETED" {
		httpx.JSON(w, http.StatusOK, map[string]any{
			"success": true, "status": "PAID", "type": "event",
			"amount": p["amount"], "customerName": name, "customerEmail": email,
			"eventTitle": fsutil.DefaultStr(fsutil.Str(p, "eventTitle"), "Event"),
		})
		return
	}
	paid := fsutil.Bool(p, "isMock")
	if !paid && m.cf.AppID != "" && m.cf.SecretKey != "" {
		if cfData, err := m.callCashfreeGetOrder(r, orderID); err == nil {
			paid = cfData["order_status"] == "PAID"
		}
	}
	if !paid {
		httpx.JSON(w, http.StatusOK, map[string]any{"success": false, "status": "FAILED", "error": "Payment verification failed."})
		return
	}
	eventID := fsutil.Str(p, "eventId")
	evTitle := "MLSC Event"
	evDate := ""
	evTime := ""
	evVenue := ""
	evURL := "https://mlscsvec.com/events/" + eventID
	if evDoc, err := m.fs.Collection("events").Doc(eventID).Get(ctx); err == nil && evDoc.Exists() {
		ed := evDoc.Data()
		evTitle = fsutil.DefaultStr(fsutil.Str(ed, "title"), "MLSC Event")
		evDate = fsutil.ISO(ed, "date")
		evTime = fsutil.Str(ed, "time")
		evVenue = fsutil.Str(ed, "venue")
		if link := fsutil.Str(ed, "eventLink"); link != "" {
			evURL = link
		}
	}
	now := time.Now().UTC().Format(time.RFC3339)
	regID := orderID
	uid := fsutil.Str(p, "userId")
	if regData != nil {
		regData["registeredAt"] = now
		regData["orderId"] = orderID
		regData["paymentStatus"] = "PAID"
		regData["amountPaid"] = p["amount"]
		if uid != "" {
			regData["userId"] = uid
		}
		if ref, _, addErr := m.fs.Collection("events").Doc(eventID).Collection("registrations").Add(ctx, regData); addErr == nil {
			regID = ref.ID
		}
		if uid != "" && httpx.IsValidDocID(uid) {
			_, _ = m.fs.Collection("users").Doc(uid).Collection("registeredEvents").Doc(eventID).Set(ctx, map[string]any{
				"eventId":      eventID,
				"eventTitle":   evTitle,
				"eventDate":    evDate,
				"registeredAt": now,
			}, firestore.MergeAll)
		}
	}
	_, _ = pendingRef.Update(ctx, []firestore.Update{
		{Path: "status", Value: "COMPLETED"},
		{Path: "eventTitle", Value: evTitle},
		{Path: "updatedAt", Value: now},
	})
	if m.mail != nil && m.mail.Configured() && email != "" {
		var amt float64
		switch v := p["amount"].(type) {
		case float64:
			amt = v
		case int64:
			amt = float64(v)
		}
		subj, body := mailer.EventRegistrationEmail(name, evTitle, evDate, evTime, evVenue, regID, amt, evURL)
		if sendErr := m.mail.SendHTML(email, subj, body); sendErr != nil {
			slog.Warn("paid_event_registration_email_failed", "eventId", eventID, "orderId", orderID, "err", sendErr.Error())
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"success": true, "status": "PAID", "type": "event",
		"amount": p["amount"], "customerName": name, "customerEmail": email,
		"eventTitle": evTitle,
	})
}

func (m *Module) resendDonationInvoice(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid donation ID.")
		return
	}
	if m.mail == nil || !m.mail.Configured() {
		httpx.Error(w, http.StatusServiceUnavailable, "SMTP mailer is not configured.")
		return
	}
	doc, err := m.fs.Collection("donations").Doc(id).Get(r.Context())
	if err != nil {
		httpx.Error(w, http.StatusNotFound, "Donation record not found.")
		return
	}
	d := doc.Data()
	var amt float64
	switch v := d["amount"].(type) {
	case float64:
		amt = v
	case int64:
		amt = float64(v)
	}
	dateStr := fsutil.ISO(d, "createdAt")
	if t, err := time.Parse(time.RFC3339, dateStr); err == nil {
		dateStr = t.Format("02 Jan 2006")
	}
	subj, body := mailer.DonationReceiptEmail(fsutil.Str(d, "customerName"), id, fsutil.Str(d, "purpose"), dateStr, amt)
	if err := m.mail.SendHTML(fsutil.Str(d, "customerEmail"), subj, body); err != nil {
		httpx.Error(w, http.StatusBadGateway, "Failed to send invoice email.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) callCashfreeCreateOrder(r *http.Request, orderID string, amount float64, name, email, phone, returnURL string) (map[string]any, error) {
	payload := map[string]any{
		"order_id":       orderID,
		"order_amount":   amount,
		"order_currency": "INR",
		"customer_details": map[string]any{
			"customer_id":    sanitizeCustomerID(email),
			"customer_name":  name,
			"customer_email": email,
			"customer_phone": phone,
		},
		"order_meta": map[string]string{"return_url": returnURL},
	}
	body, _ := json.Marshal(payload)
	req, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, m.cfBaseURL()+"/orders", bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-version", "2023-08-01")
	req.Header.Set("x-client-id", m.cf.AppID)
	req.Header.Set("x-client-secret", m.cf.SecretKey)
	resp, err := m.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("cashfree request failed")
	}
	defer func() { _ = resp.Body.Close() }()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 128<<10))
	if resp.StatusCode >= 400 {
		detail := extractCashfreeError(raw)
		slog.Warn("cashfree_create_order_failed", "status", resp.StatusCode, "detail", detail, "env", m.cf.Env)
		if detail != "" {
			return nil, fmt.Errorf("cashfree returned HTTP %d: %s", resp.StatusCode, detail)
		}
		return nil, fmt.Errorf("cashfree returned HTTP %d", resp.StatusCode)
	}
	var out map[string]any
	_ = json.Unmarshal(raw, &out)
	return out, nil
}

func (m *Module) callCashfreeGetOrder(r *http.Request, orderID string) (map[string]any, error) {
	req, _ := http.NewRequestWithContext(r.Context(), http.MethodGet, m.cfBaseURL()+"/orders/"+orderID, nil)
	req.Header.Set("x-api-version", "2023-08-01")
	req.Header.Set("x-client-id", m.cf.AppID)
	req.Header.Set("x-client-secret", m.cf.SecretKey)
	resp, err := m.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 128<<10))
	if resp.StatusCode >= 400 {
		return nil, fmt.Errorf("cashfree status %d", resp.StatusCode)
	}
	var out map[string]any
	_ = json.Unmarshal(raw, &out)
	return out, nil
}
