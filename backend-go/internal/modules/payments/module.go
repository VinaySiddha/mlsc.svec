package payments

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"regexp"
	"strings"
	"time"

	"cloud.google.com/go/firestore"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/app"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/httpx"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/mailer"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/middleware"
	"github.com/VinaySiddha/mlsc.svec/backend-go/internal/platform/roles"
	"github.com/go-chi/chi/v5"
	"google.golang.org/api/iterator"
)

// Explicit allowlist of exact Firestore payment collections.
var paymentCollections = map[string]string{
	"donations":    "donations",
	"mlsc":         "mlsc_payments",
	"custom":       "customPayments",
	"pending-regs": "pendingEventRegistrations",
	"ats":          "atsPayments",
}

// CashfreeConfig holds Cashfree PG API credentials.
type CashfreeConfig struct {
	AppID     string
	SecretKey string
	Env       string // "sandbox" | "production"
}

type Module struct {
	fs         *firestore.Client
	cf         CashfreeConfig
	mail       *mailer.Client
	httpClient *http.Client
}

func NewModule(fs *firestore.Client, cf CashfreeConfig) *Module {
	return &Module{
		fs:         fs,
		cf:         cf,
		httpClient: &http.Client{Timeout: 15 * time.Second},
	}
}

func (m *Module) Name() string { return "payments" }

func (m *Module) RegisterRoutes(r app.Routers, _ *middleware.Authenticator) {
	// Public Cashfree checkout & HMAC-verified webhook
	r.V1.Get("/payments/settings", m.getGatewaySettings)
	r.V1.Post("/payments/cashfree/order", m.createDonationAndCFOrder)
	r.V1.Get("/payments/cashfree/verify/{orderId}", m.verifyCashfreeOrder)
	r.V1.Post("/payments/cashfree/webhook", m.cashfreeWebhook)
	r.V1.Post("/payments/mlsc/initiate", m.initiateMLSCPayment)
	r.V1.Post("/payments/mlsc/manual", m.submitManualPayment)
	r.V1.Get("/payments/mlsc/verify/{orderId}", m.verifyMLSCPayment)
	r.V1.Post("/payments/event/order", m.createEventOrder)
	r.V1.Get("/payments/event/verify/{orderId}", m.verifyEventOrder)

	// Listing MLSC payments requires authentication; non-admins can only view their own email.
	r.Auth.Get("/payments/mlsc", m.listMLSCPayments)

	r.Admin.Group(func(adm chi.Router) {
		adm.Use(middleware.RequireRole(roles.FullAdmin...))
		adm.Put("/payments/settings", m.updateGatewaySettings)
		adm.Post("/payments/mlsc/{orderId}/approve", m.approveMLSCPayment)
		adm.Post("/payments/mlsc/{orderId}/reject", m.rejectMLSCPayment)
		adm.Post("/payments/mlsc/{orderId}/refund", m.refundMLSCPayment)
		adm.Post("/payments/donations/{id}/resend-invoice", m.resendDonationInvoice)
		adm.Get("/payments/summary", m.summary)
		adm.Get("/payments/{kind}", m.listByKind)
		adm.Patch("/payments/{kind}/{id}/status", m.updateStatus)
	})
}

func (m *Module) cfBaseURL() string {
	if strings.EqualFold(m.cf.Env, "production") {
		return "https://api.cashfree.com/pg"
	}
	return "https://sandbox.cashfree.com/pg"
}

// VerifyCashfreeSignature checks Cashfree webhook HMAC-SHA256(timestamp + rawBody, secret).
func VerifyCashfreeSignature(secret, timestamp string, rawBody []byte, signature string) bool {
	if secret == "" || timestamp == "" || signature == "" {
		return false
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(timestamp))
	mac.Write(rawBody)
	expected := base64.StdEncoding.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expected), []byte(signature))
}

var invalidCustomerIDChars = regexp.MustCompile(`[^a-zA-Z0-9_-]+`)

func sanitizeCustomerID(email string) string {
	s := invalidCustomerIDChars.ReplaceAllString(strings.ToLower(strings.TrimSpace(email)), "_")
	s = strings.Trim(s, "_-")
	if s == "" {
		return "guest_user"
	}
	if len(s) > 48 {
		s = s[:48]
	}
	return s
}

func extractCashfreeError(raw []byte) string {
	var body struct {
		Message string `json:"message"`
		Code    string `json:"code"`
	}
	if json.Unmarshal(raw, &body) == nil {
		if body.Message != "" {
			if body.Code != "" {
				return fmt.Sprintf("%s (%s)", body.Message, body.Code)
			}
			return body.Message
		}
	}
	return ""
}

type cfOrderReq struct {
	OrderID       string  `json:"orderId"`
	Amount        float64 `json:"amount"`
	CustomerName  string  `json:"customerName"`
	CustomerEmail string  `json:"customerEmail"`
	CustomerPhone string  `json:"customerPhone"`
	ReturnURL     string  `json:"returnUrl"`
}

func (m *Module) createCashfreeOrder(w http.ResponseWriter, r *http.Request) {
	if m.cf.AppID == "" || m.cf.SecretKey == "" {
		httpx.Error(w, http.StatusServiceUnavailable, "Cashfree credentials are not configured.")
		return
	}
	var req cfOrderReq
	if err := httpx.DecodeJSON(w, r, &req, 16<<10); err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid order payload.")
		return
	}
	if req.Amount <= 0 || req.CustomerEmail == "" || req.CustomerName == "" {
		httpx.Error(w, http.StatusBadRequest, "Amount (>0), customerName, and customerEmail are required.")
		return
	}
	orderID := strings.TrimSpace(req.OrderID)
	if orderID == "" {
		orderID = fmt.Sprintf("mlsc_%d", time.Now().UnixMilli())
	}

	payload := map[string]any{
		"order_id":       orderID,
		"order_amount":   req.Amount,
		"order_currency": "INR",
		"customer_details": map[string]any{
			"customer_id":    sanitizeCustomerID(req.CustomerEmail),
			"customer_name":  req.CustomerName,
			"customer_email": req.CustomerEmail,
			"customer_phone": req.CustomerPhone,
		},
	}
	if req.ReturnURL != "" {
		payload["order_meta"] = map[string]string{"return_url": req.ReturnURL}
	}

	body, _ := json.Marshal(payload)
	cfReq, _ := http.NewRequestWithContext(r.Context(), http.MethodPost, m.cfBaseURL()+"/orders", bytes.NewReader(body))
	cfReq.Header.Set("Content-Type", "application/json")
	cfReq.Header.Set("x-api-version", "2023-08-01")
	cfReq.Header.Set("x-client-id", m.cf.AppID)
	cfReq.Header.Set("x-client-secret", m.cf.SecretKey)

	resp, err := m.httpClient.Do(cfReq)
	if err != nil {
		httpx.Error(w, http.StatusBadGateway, "Cashfree request failed.")
		return
	}
	defer func() { _ = resp.Body.Close() }()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 128<<10))
	if resp.StatusCode >= 400 {
		detail := extractCashfreeError(raw)
		slog.Warn("cashfree_create_order_failed", "status", resp.StatusCode, "detail", detail, "env", m.cf.Env)
		if detail != "" {
			httpx.Error(w, http.StatusBadGateway, fmt.Sprintf("Cashfree HTTP %d: %s", resp.StatusCode, detail))
		} else {
			httpx.Error(w, http.StatusBadGateway, "Cashfree order creation failed.")
		}
		return
	}

	var parsed map[string]any
	_ = json.Unmarshal(raw, &parsed)
	httpx.JSON(w, http.StatusCreated, parsed)
}

func (m *Module) verifyCashfreeOrder(w http.ResponseWriter, r *http.Request) {
	orderID := chi.URLParam(r, "orderId")
	if !httpx.IsValidDocID(orderID) {
		httpx.Error(w, http.StatusBadRequest, "Invalid order ID.")
		return
	}
	if m.cf.AppID == "" || m.cf.SecretKey == "" {
		httpx.Error(w, http.StatusServiceUnavailable, "Cashfree credentials are not configured.")
		return
	}

	cfReq, _ := http.NewRequestWithContext(r.Context(), http.MethodGet, m.cfBaseURL()+"/orders/"+orderID, nil)
	cfReq.Header.Set("x-api-version", "2023-08-01")
	cfReq.Header.Set("x-client-id", m.cf.AppID)
	cfReq.Header.Set("x-client-secret", m.cf.SecretKey)

	resp, err := m.httpClient.Do(cfReq)
	if err != nil {
		httpx.Error(w, http.StatusBadGateway, "Cashfree verification failed.")
		return
	}
	defer func() { _ = resp.Body.Close() }()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 128<<10))
	if resp.StatusCode >= 400 {
		httpx.Error(w, http.StatusBadGateway, "Order lookup failed.")
		return
	}
	var parsed map[string]any
	_ = json.Unmarshal(raw, &parsed)
	httpx.JSON(w, http.StatusOK, parsed)
}

func (m *Module) cashfreeWebhook(w http.ResponseWriter, r *http.Request) {
	raw, err := io.ReadAll(io.LimitReader(r.Body, 256<<10))
	if err != nil {
		httpx.Error(w, http.StatusBadRequest, "Invalid webhook body.")
		return
	}
	ts := r.Header.Get("x-webhook-timestamp")
	sig := r.Header.Get("x-webhook-signature")
	if !VerifyCashfreeSignature(m.cf.SecretKey, ts, raw, sig) {
		httpx.Error(w, http.StatusUnauthorized, "Invalid webhook signature.")
		return
	}

	var evt struct {
		Data struct {
			Order struct {
				OrderID     string `json:"order_id"`
				OrderStatus string `json:"order_status"`
			} `json:"order"`
		} `json:"data"`
	}
	if err := json.Unmarshal(raw, &evt); err != nil || evt.Data.Order.OrderID == "" {
		httpx.Error(w, http.StatusBadRequest, "Malformed webhook event.")
		return
	}

	if evt.Data.Order.OrderStatus == "PAID" {
		_, _ = m.fs.Collection("donations").Doc(evt.Data.Order.OrderID).Set(r.Context(), map[string]any{
			"status":    "PAID",
			"updatedAt": time.Now().UTC().Format(time.RFC3339),
		}, firestore.MergeAll)
	}
	httpx.JSON(w, http.StatusOK, map[string]bool{"received": true})
}

func (m *Module) summary(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	donations, err := m.fetchAll(ctx, "donations", 500)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load donations.")
		return
	}
	var totalPaid float64
	var paidCount, pendingCount int
	for _, d := range donations {
		st, _ := d["status"].(string)
		switch st {
		case "PAID":
			paidCount++
			switch amt := d["amount"].(type) {
			case float64:
				totalPaid += amt
			case int64:
				totalPaid += float64(amt)
			}
		case "PENDING":
			pendingCount++
		}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"totalDonationsAmount":  totalPaid,
		"paidDonationsCount":    paidCount,
		"pendingDonationsCount": pendingCount,
	})
}

func (m *Module) listByKind(w http.ResponseWriter, r *http.Request) {
	kind := chi.URLParam(r, "kind")
	col, ok := paymentCollections[kind]
	if !ok {
		httpx.Error(w, http.StatusBadRequest, "Invalid payment kind.")
		return
	}
	items, err := m.fetchAll(r.Context(), col, 200)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to load payment records.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"kind": kind, "items": items})
}

type statusReq struct {
	Status string `json:"status"`
}

func (m *Module) updateStatus(w http.ResponseWriter, r *http.Request) {
	kind := chi.URLParam(r, "kind")
	id := chi.URLParam(r, "id")
	col, ok := paymentCollections[kind]
	if !ok {
		httpx.Error(w, http.StatusBadRequest, "Invalid payment kind.")
		return
	}
	if !httpx.IsValidDocID(id) {
		httpx.Error(w, http.StatusBadRequest, "Invalid payment ID.")
		return
	}
	var req statusReq
	if err := httpx.DecodeJSON(w, r, &req, 4096); err != nil || req.Status == "" {
		httpx.Error(w, http.StatusBadRequest, "Status is required.")
		return
	}
	if _, err := m.fs.Collection(col).Doc(id).Update(r.Context(), []firestore.Update{
		{Path: "status", Value: req.Status},
		{Path: "updatedAt", Value: time.Now().UTC().Format(time.RFC3339)},
	}); err != nil {
		httpx.Error(w, http.StatusInternalServerError, "Failed to update payment status.")
		return
	}
	httpx.JSON(w, http.StatusOK, map[string]any{"success": true})
}

func (m *Module) fetchAll(ctx context.Context, col string, limit int) ([]map[string]any, error) {
	it := m.fs.Collection(col).Limit(limit).Documents(ctx)
	defer it.Stop()
	out := make([]map[string]any, 0)
	for {
		doc, err := it.Next()
		if err == iterator.Done {
			break
		}
		if err != nil {
			return nil, err
		}
		d := doc.Data()
		d["id"] = doc.Ref.ID
		out = append(out, d)
	}
	return out, nil
}
