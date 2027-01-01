package mailer

import (
	"strings"
	"testing"
)

func TestBuildMessageSanitizesCRLF(t *testing.T) {
	raw := string(BuildMessage("from@mlsc.svec\r\nBcc: evil@x.com", "to@mlsc.svec\n", "Hello\r\nInjected", "<p>Hi</p>"))
	if strings.Contains(raw, "Bcc: evil@x.com") && !strings.Contains(raw, "From: from@mlsc.svecBcc:") {
		t.Fatalf("CRLF header injection not stripped: %q", raw)
	}
	if strings.Contains(raw, "\r\nInjected") {
		t.Fatalf("subject CRLF not stripped: %q", raw)
	}
	if !strings.Contains(raw, "<p>Hi</p>") {
		t.Fatalf("body missing")
	}
}
