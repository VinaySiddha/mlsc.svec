package operations

import (
	"testing"
)

func TestClassifySystemLog(t *testing.T) {
	tests := []struct {
		name     string
		logType  string
		title    string
		details  string
		wantCat  string
		wantSev  string
	}{
		{"auth login", "activity", "Admin Login", "Signed in via Google", "auth", "info"},
		{"auth denied", "error", "Unauthorized access", "403 forbidden", "auth", "error"},
		{"email sent", "activity", "Onboarding invite email sent", "SMTP OK", "email", "info"},
		{"event created", "activity", "Event Created", "AI Workshop", "events", "info"},
		{"payment failed", "error", "Cashfree payment failed", "Signature mismatch", "payments", "error"},
		{"team member", "activity", "Team Member Invited", "Added to chapter 4.0", "team", "info"},
		{"application", "activity", "Application Submitted", "Ref MLSC-123", "applications", "info"},
		{"generic error", "error", "Unexpected nil pointer", "stack trace", "error", "error"},
		{"generic activity", "activity", "Settings updated", "Toggle saved", "activity", "info"},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			gotCat, gotSev := classifySystemLog(tc.logType, tc.title, tc.details)
			if gotCat != tc.wantCat || gotSev != tc.wantSev {
				t.Fatalf("got (%s, %s), want (%s, %s)", gotCat, gotSev, tc.wantCat, tc.wantSev)
			}
		})
	}
}

func TestParseAnyTimestamp(t *testing.T) {
	cases := []string{
		"2027-01-01T07:00:00Z",
		"2027-01-01T07:00:00.123456Z",
		"2027-01-01 07:00:00",
		"2027-01-01",
	}
	for _, raw := range cases {
		if parseAnyTimestamp(raw).IsZero() {
			t.Fatalf("expected valid time for %q", raw)
		}
	}
	if !parseAnyTimestamp("").IsZero() {
		t.Fatalf("expected zero time for empty string")
	}
}
