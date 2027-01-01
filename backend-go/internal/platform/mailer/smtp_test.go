package mailer

import (
	"strings"
	"testing"
)

func TestBuildMessageSanitizesCRLFAndUsesSenderName(t *testing.T) {
	raw := string(BuildMessage("from@mlsc.svec\r\nBcc: evil@x.com", "to@mlsc.svec\n", "Hello\r\nInjected", "<p>Hi</p>"))
	if !strings.Contains(raw, `From: "MLSC SVEC" <from@mlsc.svecBcc: evil@x.com>`) {
		t.Fatalf("expected MLSC SVEC sender display name with sanitized CRLF, got: %q", raw)
	}
	if strings.Contains(raw, "\r\nBcc: evil@x.com") {
		t.Fatalf("CRLF header injection not stripped: %q", raw)
	}
	if strings.Contains(raw, "\r\nInjected") {
		t.Fatalf("subject CRLF not stripped: %q", raw)
	}
	if !strings.Contains(raw, "<p>Hi</p>") {
		t.Fatalf("body missing")
	}
}
