package mailer

import (
	"strings"
	"testing"
)

func TestTemplatesEscapeUntrustedInputAndBrandFooter(t *testing.T) {
	subj, body := EventReminderEmail(
		`<script>alert(1)</script>`,
		`Cloud Jam & AI`,
		`2027-02-10`,
		`10:00 AM`,
		`SVEC Auditorium`,
		`javascript:alert(1)`, // must NOT render unsafe CTA href
	)
	if !strings.Contains(subj, "Cloud Jam & AI") {
		t.Fatalf("unexpected subject: %q", subj)
	}
	if strings.Contains(body, "<script>") {
		t.Fatalf("raw <script> leaked into HTML")
	}
	if strings.Contains(body, `href="javascript:`) {
		t.Fatalf("unsafe javascript: href was rendered")
	}
	if !strings.Contains(body, "2027 Microsoft Learn Student Chapter") {
		t.Fatalf("missing 2027 brand footer")
	}
}

func TestPaymentAndContributorTemplates(t *testing.T) {
	cases := []struct {
		name string
		subj string
		html string
	}{
		func() struct{ name, subj, html string } {
			s, h := PaymentPendingEmail("Vinay", "ORD-1", "123456789012", "Workshop", 199)
			return struct{ name, subj, html string }{"PaymentPending", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := PaymentApprovedEmail("Vinay", "ORD-1", "TXN-1", "Workshop", 199)
			return struct{ name, subj, html string }{"PaymentApproved", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := PaymentRejectedEmail("Vinay", "ORD-1", "UTR mismatch")
			return struct{ name, subj, html string }{"PaymentRejected", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := DonationReceiptEmail("Vinay", "DON-1", "General", "10 Feb 2027", 500)
			return struct{ name, subj, html string }{"DonationReceipt", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := TeamInviteEmail("Vinay", "Lead", "4.0", "https://mlscsvec.com/onboard/abc", false)
			return struct{ name, subj, html string }{"TeamInvite", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := ContributorApprovedEmail("Vinay", "https://mlscsvec.com/contribute/dashboard")
			return struct{ name, subj, html string }{"ContributorApproved", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := PullRequestMergedEmail("Vinay", "Add Go mailer", "https://github.com/VinaySiddha/mlsc.svec/pull/1")
			return struct{ name, subj, html string }{"PRMerged", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := AtsPaymentResultEmail("vinay@example.com", "123456789012", true)
			return struct{ name, subj, html string }{"AtsApproved", s, h}
		}(),
	}

	for _, tc := range cases {
		if tc.subj == "" || !strings.Contains(tc.html, "<!DOCTYPE html>") {
			t.Fatalf("%s generated invalid email", tc.name)
		}
		if !strings.Contains(tc.html, "MLSC SVEC") {
			t.Fatalf("%s missing MLSC SVEC header", tc.name)
		}
	}
}

func TestLifecycleTemplates(t *testing.T) {
	checks := []struct {
		name string
		subj string
		html string
	}{
		func() struct{ name, subj, html string } {
			s, h := WelcomeEmail("Vinay", "")
			return struct{ name, subj, html string }{"Welcome", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := AdminLoginAlertEmail("Vinay", "vinay@mlsc.svec", "super_admin", "2027-01-01 06:00 UTC", "1.2.3.4")
			return struct{ name, subj, html string }{"AdminLoginAlert", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := OnboardingCompletedEmail("Vinay", "Tech Lead", "https://mlscsvec.com/team")
			return struct{ name, subj, html string }{"OnboardingCompleted", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := EventRegistrationEmail("Vinay", "Cloud Jam", "2027-02-10", "10:00 AM", "Auditorium", "REG-9", 0, "https://mlscsvec.com/events/1")
			return struct{ name, subj, html string }{"EventRegistration", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := ApplicationReceivedEmail("Vinay", "MLSC-ABCD", "gen_ai", "https://mlscsvec.com/track")
			return struct{ name, subj, html string }{"ApplicationReceived", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := ApplicationStatusEmail("Vinay", "MLSC-ABCD", "Hired", "Welcome aboard!", "https://mlscsvec.com/track")
			return struct{ name, subj, html string }{"ApplicationStatus", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := InterviewScheduledEmail("Vinay", "Gen AI", "2027-02-12", "03:00 PM", "https://meet.google.com/abc")
			return struct{ name, subj, html string }{"InterviewScheduled", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := BugReportEmail("Vinay", "BUG-12", "Login flicker", true)
			return struct{ name, subj, html string }{"BugResolved", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := RoleUpdatedEmail("Vinay", "event_admin", "")
			return struct{ name, subj, html string }{"RoleUpdated", s, h}
		}(),
		func() struct{ name, subj, html string } {
			s, h := AnnouncementEmail("Hackathon Open", "Registrations are live!", "Register Now", "https://mlscsvec.com/events")
			return struct{ name, subj, html string }{"Announcement", s, h}
		}(),
	}
	for _, tc := range checks {
		if tc.subj == "" || !strings.Contains(tc.html, "<!DOCTYPE html>") || !strings.Contains(tc.html, "2027") {
			t.Fatalf("%s generated invalid email", tc.name)
		}
	}
}
