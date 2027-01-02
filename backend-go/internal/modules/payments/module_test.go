package payments

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"testing"
)

func TestVerifyCashfreeSignature(t *testing.T) {
	secret := "test_cf_secret"
	ts := "1735689600"
	body := []byte(`{"data":{"order":{"order_id":"o1","order_status":"PAID"}}}`)

	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(ts))
	mac.Write(body)
	goodSig := base64.StdEncoding.EncodeToString(mac.Sum(nil))

	if !VerifyCashfreeSignature(secret, ts, body, goodSig) {
		t.Fatal("expected valid Cashfree signature to verify")
	}
	if VerifyCashfreeSignature(secret, ts, body, "tampered") {
		t.Fatal("expected tampered signature to fail")
	}
	if VerifyCashfreeSignature("", ts, body, goodSig) {
		t.Fatal("expected empty secret to fail")
	}
}

func TestSanitizeCustomerID(t *testing.T) {
	cases := map[string]string{
		"vinay.siddha+test@gmail.com": "vinay_siddha_test_gmail_com",
		"probe@example.com":           "probe_example_com",
		"   ":                         "guest_user",
	}
	for in, want := range cases {
		if got := sanitizeCustomerID(in); got != want {
			t.Fatalf("sanitizeCustomerID(%q) = %q, want %q", in, got, want)
		}
	}
	long := sanitizeCustomerID("abcdefghijklmnopqrstuvwxyz.abcdefghijklmnopqrstuvwxyz@example.com")
	if len(long) > 48 {
		t.Fatalf("expected length <= 48, got %d", len(long))
	}
}

func TestExtractCashfreeError(t *testing.T) {
	raw := []byte(`{"message":"customer_id must be alphanumeric","code":"customer_id_invalid"}`)
	want := "customer_id must be alphanumeric (customer_id_invalid)"
	if got := extractCashfreeError(raw); got != want {
		t.Fatalf("got %q, want %q", got, want)
	}
	if got := extractCashfreeError([]byte(`not json`)); got != "" {
		t.Fatalf("expected empty string, got %q", got)
	}
}
