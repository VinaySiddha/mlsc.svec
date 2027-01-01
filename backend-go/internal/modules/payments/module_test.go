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
