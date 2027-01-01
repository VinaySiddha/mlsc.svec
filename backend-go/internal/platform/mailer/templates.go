package mailer

import (
	"fmt"
	"html"
	"strings"
)

const (
	BrandPrimary = "#0078D4" // Microsoft Blue
	BrandSuccess = "#0F7B0F" // Clean Emerald
	BrandWarning = "#B45309" // Warm Amber
	BrandDanger  = "#C42B1C" // Accessible Red
	BrandLogoURL = "https://mlscsvec.com/logo.png"
	SupportEmail = "microsoftlearnstudentclub@gmail.com"
	FontSans     = `'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif`
	FontMono     = `'JetBrains Mono','JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace`
)

// DetailRow is a single label/value row inside a structured email summary card.
type DetailRow struct {
	Label string
	Value string
	Mono  bool
}

// LayoutOptions configures the shared MLSC SVEC responsive HTML email shell.
type LayoutOptions struct {
	Preheader   string // Hidden inbox preview text
	Eyebrow     string // Small uppercase label above headline
	Headline    string // Main email title
	AccentColor string // Hex color for top bar & primary CTA (defaults to BrandPrimary)
	BadgeText   string // Optional status pill shown above eyebrow
	BadgeBg     string // Optional pill background
	BadgeColor  string // Optional pill text color
	BodyHTML    string // Pre-escaped inner HTML content
	CTALabel    string // Optional single primary CTA button label
	CTAURL      string // Optional CTA destination URL
	FooterNote  string // Optional context line below signature
}

// RenderLayout wraps pre-escaped body HTML inside a table-based, mobile-responsive,
// Outlook/Gmail/Apple Mail safe MLSC SVEC card shell.
func RenderLayout(opts LayoutOptions) string {
	accent := opts.AccentColor
	if accent == "" {
		accent = BrandPrimary
	}
	preheader := html.EscapeString(strings.TrimSpace(opts.Preheader))
	eyebrow := html.EscapeString(strings.TrimSpace(opts.Eyebrow))
	headline := html.EscapeString(strings.TrimSpace(opts.Headline))

	var badgeBlock string
	if strings.TrimSpace(opts.BadgeText) != "" {
		bg := opts.BadgeBg
		if bg == "" {
			bg = "#EFF6FC"
		}
		fg := opts.BadgeColor
		if fg == "" {
			fg = accent
		}
		badgeBlock = fmt.Sprintf(
			`<div style="margin:0 0 14px 0;"><span style="display:inline-block;padding:4px 12px;border-radius:999px;background-color:%s;color:%s;font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">%s</span></div>`,
			bg, fg, html.EscapeString(opts.BadgeText),
		)
	}

	var eyebrowBlock string
	if eyebrow != "" {
		eyebrowBlock = fmt.Sprintf(
			`<p style="margin:0 0 8px 0;font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:12px;font-weight:600;letter-spacing:0.8px;text-transform:uppercase;color:#64748B;">%s</p>`,
			eyebrow,
		)
	}

	var ctaBlock string
	if strings.TrimSpace(opts.CTALabel) != "" && isSafeURL(opts.CTAURL) {
		ctaBlock = fmt.Sprintf(
			`<table cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 6px 0;">
  <tr>
    <td align="center" bgcolor="%s" style="border-radius:8px;">
      <a href="%s" target="_blank" rel="noopener noreferrer"
         style="display:inline-block;padding:13px 26px;font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:18px;color:#FFFFFF;text-decoration:none;border-radius:8px;letter-spacing:0.2px;">%s</a>
    </td>
  </tr>
</table>`,
			accent, html.EscapeString(opts.CTAURL), html.EscapeString(opts.CTALabel),
		)
	}

	var footerNoteBlock string
	if strings.TrimSpace(opts.FooterNote) != "" {
		footerNoteBlock = fmt.Sprintf(
			`<p style="margin:18px 0 0 0;font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:12px;line-height:18px;color:#64748B;">%s</p>`,
			html.EscapeString(opts.FooterNote),
		)
	}

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>%s</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Google+Sans:wght@400;500;700&family=Roboto:wght@400;500;700&family=JetBrains+Mono:wght@500;600&display=swap" rel="stylesheet">
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust:100%%; -ms-text-size-adjust:100%%; font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif; }
    table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }
    img { -ms-interpolation-mode:bicubic; border:0; outline:none; text-decoration:none; }
    table { border-collapse:collapse !important; }
    body { margin:0 !important; padding:0 !important; width:100%% !important; background-color:#F3F5F8; -webkit-font-smoothing:antialiased; }
    @media only screen and (max-width: 620px) {
      .email-shell { width:100%% !important; border-radius:0 !important; }
      .email-pad { padding:24px 20px !important; }
      .email-title { font-size:22px !important; line-height:28px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F3F5F8;">
  <!-- Hidden inbox preheader -->
  <div style="display:none;font-size:1px;color:#F3F5F8;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">%s</div>

  <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F3F5F8;padding:32px 12px;">
    <tr>
      <td align="center" valign="top">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="email-shell"
               style="max-width:600px;width:100%%;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 4px 16px rgba(15,23,42,0.05);">
          <!-- Top Accent Bar -->
          <tr>
            <td height="5" style="background-color:%s;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Header -->
          <tr>
            <td class="email-pad" style="padding:24px 36px 20px 36px;border-bottom:1px solid #F1F5F9;">
              <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <img src="%s" alt="MLSC SVEC" width="30" height="30" style="display:block;border-radius:6px;">
                        </td>
                        <td valign="middle" style="font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:14px;font-weight:700;color:#0F172A;letter-spacing:-0.1px;">
                          MLSC SVEC
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle" style="font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:11px;font-weight:600;color:#64748B;letter-spacing:0.6px;text-transform:uppercase;">
                    Student Chapter
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Hero & Body -->
          <tr>
            <td class="email-pad" style="padding:32px 36px 28px 36px;font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:15px;line-height:24px;color:#334155;">
              %s
              %s
              <h1 class="email-title" style="margin:0 0 20px 0;font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:25px;font-weight:700;line-height:32px;letter-spacing:-0.3px;color:#0F172A;">%s</h1>
              %s
              %s
              %s
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="email-pad" style="padding:22px 36px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;font-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:12px;line-height:19px;color:#64748B;">
              <p style="margin:0 0 6px 0;font-weight:600;color:#475569;">Microsoft Learn Student Chapter &middot; Sri Vasavi Engineering College</p>
              <p style="margin:0 0 8px 0;">Need help? Reach us at <a href="mailto:%s" style="color:%s;text-decoration:none;font-weight:500;">%s</a></p>
              <p style="margin:0;font-size:11px;color:#94A3B8;">&copy; 2027 Microsoft Learn Student Chapter — SVEC. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`,
		headline, preheader, accent, BrandLogoURL,
		badgeBlock, eyebrowBlock, headline, opts.BodyHTML, ctaBlock, footerNoteBlock,
		SupportEmail, accent, SupportEmail,
	)
}

// Paragraph formats an escaped body paragraph with consistent rhythm.
func Paragraph(text string) string {
	return fmt.Sprintf(`<p style="margin:0 0 14px 0;">%s</p>`, html.EscapeString(text))
}

// Greeting formats a warm salutation.
func Greeting(name string) string {
	n := strings.TrimSpace(name)
	if n == "" {
		n = "there"
	}
	return fmt.Sprintf(`<p style="margin:0 0 14px 0;color:#0F172A;">Hi <strong>%s</strong>,</p>`, html.EscapeString(n))
}

// DetailTable renders a clean bordered summary card of label/value pairs.
func DetailTable(rows []DetailRow) string {
	var b strings.Builder
	b.WriteString(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 22px 0;background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;">`)
	for i, row := range rows {
		border := `border-bottom:1px solid #E2E8F0;`
		if i == len(rows)-1 {
			border = ""
		}
		font := `'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif`
		if row.Mono {
			font = `'JetBrains Mono','SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace`
		}
		b.WriteString(fmt.Sprintf(
			`<tr>
  <td style="padding:11px 16px;%sfont-family:'Google Sans','Roboto','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;font-size:13px;color:#64748B;font-weight:500;width:40%%;">%s</td>
  <td align="right" style="padding:11px 16px;%sfont-family:%s;font-size:13px;color:#0F172A;font-weight:600;word-break:break-word;">%s</td>
</tr>`,
			border, html.EscapeString(row.Label), border, font, html.EscapeString(dashIfEmpty(row.Value)),
		))
	}
	b.WriteString(`</table>`)
	return b.String()
}

// CalloutBox renders a left-accented note block (used for feedback, reasons, guidelines).
func CalloutBox(title, body, accentColor, bgColor string) string {
	return fmt.Sprintf(
		`<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 22px 0;background-color:%s;border-left:4px solid %s;border-radius:0 8px 8px 0;">
  <tr>
    <td style="padding:14px 18px;">
      <p style="margin:0 0 4px 0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:%s;">%s</p>
      <p style="margin:0;font-size:14px;line-height:21px;color:#1E293B;white-space:pre-line;">%s</p>
    </td>
  </tr>
</table>`,
		bgColor, accentColor, accentColor, html.EscapeString(title), html.EscapeString(body),
	)
}

// Signature adds a clean closing team sign-off.
func Signature(teamName string) string {
	if strings.TrimSpace(teamName) == "" {
		teamName = "MLSC SVEC Team"
	}
	return fmt.Sprintf(
		`<div style="margin:24px 0 0 0;padding-top:16px;border-top:1px solid #F1F5F9;">
  <p style="margin:0 0 2px 0;font-size:13px;color:#64748B;">Warm regards,</p>
  <p style="margin:0;font-size:14px;font-weight:700;color:#0F172A;">%s</p>
</div>`,
		html.EscapeString(teamName),
	)
}

func isSafeURL(raw string) bool {
	s := strings.TrimSpace(strings.ToLower(raw))
	return strings.HasPrefix(s, "https://") || strings.HasPrefix(s, "http://")
}

func dashIfEmpty(s string) string {
	if strings.TrimSpace(s) == "" {
		return "—"
	}
	return s
}

// -----------------------------------------------------------------------------
// Ready-to-send MLSC SVEC transactional email templates
// -----------------------------------------------------------------------------

func EventReminderEmail(name, eventTitle, date, timeStr, venue, eventURL string) (string, string) {
	subject := fmt.Sprintf("Reminder: %s — See You Soon", eventTitle)
	body := Greeting(name) +
		Paragraph(fmt.Sprintf("This is a quick reminder that %s is coming up. Please keep your event details handy and arrive a few minutes early for smooth check-in.", eventTitle)) +
		DetailTable([]DetailRow{
			{Label: "Event", Value: eventTitle},
			{Label: "Date", Value: date},
			{Label: "Time", Value: timeStr},
			{Label: "Venue", Value: venue},
		}) +
		Signature("MLSC SVEC Events Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Reminder for %s at %s.", eventTitle, venue),
		BadgeText:   "Upcoming Event",
		Eyebrow:     "Event Reminder",
		Headline:    eventTitle,
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "View Event Details",
		CTAURL:      eventURL,
	})
}

func EventFeedbackEmail(name, eventTitle, feedbackURL string) (string, string) {
	subject := fmt.Sprintf("Thank You for Attending %s — Share Your Feedback", eventTitle)
	body := Greeting(name) +
		Paragraph(fmt.Sprintf("Thank you for being part of %s! Your feedback helps us plan stronger workshops, speakers, and hands-on sessions for the community.", eventTitle)) +
		Paragraph("It takes less than 2 minutes to share your thoughts.") +
		Signature("MLSC SVEC Events Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Share your quick feedback for %s.", eventTitle),
		BadgeText:   "Feedback",
		Eyebrow:     "Post-Event Survey",
		Headline:    "How was " + eventTitle + "?",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Submit Feedback",
		CTAURL:      feedbackURL,
	})
}

func TeamInviteEmail(name, role, chapter, onboardURL string, isReminder bool) (string, string) {
	subject := "You're Invited to Join the MLSC SVEC Team"
	badge := "Team Invitation"
	headline := "Welcome to the team!"
	intro := "You have been invited to activate your official MLSC SVEC team profile. Complete your onboarding to appear on the chapter roster."
	if isReminder {
		subject = "Reminder: Complete Your MLSC SVEC Team Profile"
		badge = "Action Required"
		headline = "Finish setting up your profile"
		intro = "We noticed your team profile is still pending activation. Please take a minute to complete your onboarding using the link below."
	}
	rows := []DetailRow{}
	if strings.TrimSpace(role) != "" {
		rows = append(rows, DetailRow{Label: "Role", Value: role})
	}
	if strings.TrimSpace(chapter) != "" {
		rows = append(rows, DetailRow{Label: "Chapter", Value: chapter})
	}
	detailHTML := ""
	if len(rows) > 0 {
		detailHTML = DetailTable(rows)
	}
	body := Greeting(name) + Paragraph(intro) + detailHTML + Signature("MLSC SVEC Leadership")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   intro,
		BadgeText:   badge,
		Eyebrow:     "Team Onboarding",
		Headline:    headline,
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Complete Onboarding",
		CTAURL:      onboardURL,
		FooterNote:  "This onboarding link is unique to you. Please do not share it.",
	})
}

func TeamProfileEditEmail(name, editURL string) (string, string) {
	subject := "Update Your MLSC SVEC Team Profile"
	body := Greeting(name) +
		Paragraph("Use the button below to review and update your public photo, role details, or LinkedIn link on the MLSC SVEC team page.") +
		Signature("MLSC SVEC Leadership")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   "Update your photo, bio, or links on the MLSC team roster.",
		BadgeText:   "Profile Update",
		Eyebrow:     "Team Directory",
		Headline:    "Edit your team profile",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Open Profile Editor",
		CTAURL:      editURL,
	})
}

func PaymentPendingEmail(name, orderID, utr, purpose string, amount float64) (string, string) {
	subject := fmt.Sprintf("Payment Submitted — Pending Verification [%s]", orderID)
	body := Greeting(name) +
		Paragraph("We have received your manual payment submission via MLSC Pay. Our team will verify the reference against our bank statement and send your confirmation receipt shortly.") +
		DetailTable([]DetailRow{
			{Label: "Order ID", Value: orderID, Mono: true},
			{Label: "UTR / Reference", Value: utr, Mono: true},
			{Label: "Purpose", Value: purpose},
			{Label: "Amount", Value: fmt.Sprintf("INR %.2f", amount)},
			{Label: "Status", Value: "Awaiting Verification"},
		}) +
		Signature("MLSC SVEC Accounts Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Payment %s received and awaiting verification.", orderID),
		BadgeText:   "Pending Review",
		BadgeBg:     "#FEF3C7",
		BadgeColor:  BrandWarning,
		Eyebrow:     "MLSC Pay",
		Headline:    "Payment submission received",
		AccentColor: BrandWarning,
		BodyHTML:    body,
	})
}

func PaymentApprovedEmail(name, orderID, txnID, purpose string, amount float64) (string, string) {
	subject := fmt.Sprintf("Payment Confirmed — Receipt [%s]", orderID)
	body := Greeting(name) +
		Paragraph("Great news! Your payment has been verified and confirmed. Keep this receipt for your records.") +
		DetailTable([]DetailRow{
			{Label: "Order ID", Value: orderID, Mono: true},
			{Label: "Transaction ID", Value: txnID, Mono: true},
			{Label: "Purpose", Value: purpose},
			{Label: "Amount Paid", Value: fmt.Sprintf("INR %.2f", amount)},
			{Label: "Status", Value: "Confirmed"},
		}) +
		Signature("MLSC SVEC Accounts Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Your payment %s has been verified.", orderID),
		BadgeText:   "Confirmed",
		BadgeBg:     "#DCFCE7",
		BadgeColor:  BrandSuccess,
		Eyebrow:     "Payment Receipt",
		Headline:    "Payment verified successfully",
		AccentColor: BrandSuccess,
		BodyHTML:    body,
	})
}

func PaymentRejectedEmail(name, orderID, reason string) (string, string) {
	subject := fmt.Sprintf("Payment Verification Failed — Action Required [%s]", orderID)
	body := Greeting(name) +
		Paragraph("We were unable to verify your manual payment submission. Please review the reason below and resubmit with the correct transaction reference.") +
		DetailTable([]DetailRow{
			{Label: "Order ID", Value: orderID, Mono: true},
			{Label: "Status", Value: "Verification Failed"},
		}) +
		CalloutBox("Reason", reason, BrandDanger, "#FEF2F2") +
		Signature("MLSC SVEC Accounts Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Action needed for payment %s.", orderID),
		BadgeText:   "Action Required",
		BadgeBg:     "#FEE2E2",
		BadgeColor:  BrandDanger,
		Eyebrow:     "MLSC Pay",
		Headline:    "We couldn't verify your payment",
		AccentColor: BrandDanger,
		BodyHTML:    body,
		CTALabel:    "Contact Support",
		CTAURL:      "mailto:" + SupportEmail,
	})
}

func DonationReceiptEmail(name, orderID, purpose, date string, amount float64) (string, string) {
	subject := fmt.Sprintf("Thank You for Your Donation — Receipt [%s]", orderID)
	body := Greeting(name) +
		Paragraph("Thank you for supporting the Microsoft Learn Student Chapter at Sri Vasavi Engineering College. Your contribution helps us run free workshops, hackathons, and student learning initiatives.") +
		DetailTable([]DetailRow{
			{Label: "Order ID", Value: orderID, Mono: true},
			{Label: "Purpose", Value: dashIfEmpty(purpose)},
			{Label: "Date", Value: date},
			{Label: "Amount", Value: fmt.Sprintf("INR %.2f", amount)},
		}) +
		Signature("MLSC SVEC Finance Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Receipt for your INR %.2f contribution to MLSC SVEC.", amount),
		BadgeText:   "Receipt",
		BadgeBg:     "#DCFCE7",
		BadgeColor:  BrandSuccess,
		Eyebrow:     "Donation Confirmation",
		Headline:    "Thank you for your support!",
		AccentColor: BrandSuccess,
		BodyHTML:    body,
	})
}

func ContributorReceivedEmail(name, department string) (string, string) {
	subject := "Contributor Application Received — MLSC SVEC"
	body := Greeting(name) +
		Paragraph("Thank you for applying to contribute to MLSC SVEC open-source projects. Our engineering leads will review your submission and follow up by email.") +
		DetailTable([]DetailRow{
			{Label: "Department", Value: department},
			{Label: "Status", Value: "Under Review"},
		}) +
		Signature("MLSC SVEC Engineering Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   "We received your open-source contributor application.",
		BadgeText:   "Submitted",
		Eyebrow:     "Open Source",
		Headline:    "Application received",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
	})
}

func ContributorAdminAlertEmail(name, email, github, department, skills, message string) (string, string) {
	subject := fmt.Sprintf("[Contributor App] %s (%s)", name, department)
	body := Paragraph("A new open-source contributor application has been submitted and is awaiting review in the Operations Center.") +
		DetailTable([]DetailRow{
			{Label: "Applicant", Value: name},
			{Label: "Email", Value: email},
			{Label: "GitHub", Value: github},
			{Label: "Department", Value: department},
			{Label: "Skills", Value: skills},
		}) +
		CalloutBox("Statement", message, BrandPrimary, "#EFF6FC")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("New contributor application from %s.", name),
		BadgeText:   "Admin Alert",
		Eyebrow:     "Operations Center",
		Headline:    "New contributor request",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Open Operations Center",
		CTAURL:      "https://mlscsvec.com/admin",
	})
}

func ContributorApprovedEmail(name, dashboardURL string) (string, string) {
	subject := fmt.Sprintf("Welcome to the MLSC Developer Force, %s!", name)
	body := Greeting(name) +
		Paragraph("Congratulations! Your open-source contributor access has been approved. You can now submit pull request reviews and track updates from the Contributor Dashboard.") +
		CalloutBox("Branch Guidelines", "Fork or branch from Dev using feature/<your-github-username>, open a PR, and submit it in the dashboard for review.", BrandSuccess, "#F0FDF4") +
		Signature("MLSC SVEC Engineering Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   "Your contributor application has been approved.",
		BadgeText:   "Approved",
		BadgeBg:     "#DCFCE7",
		BadgeColor:  BrandSuccess,
		Eyebrow:     "Open Source",
		Headline:    "You're approved to contribute!",
		AccentColor: BrandSuccess,
		BodyHTML:    body,
		CTALabel:    "Open Contributor Dashboard",
		CTAURL:      dashboardURL,
	})
}

func ContributorNeedsDetailsEmail(name, feedback, reverifyURL string) (string, string) {
	subject := "Action Required: Update Your Contributor Application — MLSC SVEC"
	body := Greeting(name) +
		Paragraph("Our team reviewed your contributor application and needs a few additional details before approving your access.") +
		CalloutBox("Reviewer Feedback", feedback, BrandWarning, "#FFFBEB") +
		Signature("MLSC SVEC Engineering Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   "Please update a few details on your contributor application.",
		BadgeText:   "Action Required",
		BadgeBg:     "#FEF3C7",
		BadgeColor:  BrandWarning,
		Eyebrow:     "Open Source",
		Headline:    "Additional details requested",
		AccentColor: BrandWarning,
		BodyHTML:    body,
		CTALabel:    "Update & Resubmit",
		CTAURL:      reverifyURL,
	})
}

func PullRequestMergedEmail(name, prTitle, prLink string) (string, string) {
	subject := fmt.Sprintf("Your Pull Request Was Merged — %s", prTitle)
	body := Greeting(name) +
		Paragraph("Awesome work! Your pull request has been reviewed and merged by the MLSC SVEC maintainers. Thank you for helping build the platform.") +
		DetailTable([]DetailRow{
			{Label: "Pull Request", Value: prTitle},
			{Label: "Status", Value: "Merged"},
		}) +
		Signature("MLSC SVEC Engineering Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("PR merged: %s", prTitle),
		BadgeText:   "Merged",
		BadgeBg:     "#DCFCE7",
		BadgeColor:  BrandSuccess,
		Eyebrow:     "Open Source",
		Headline:    "Pull request merged!",
		AccentColor: BrandSuccess,
		BodyHTML:    body,
		CTALabel:    "View Pull Request",
		CTAURL:      prLink,
	})
}

func ServiceCompletedEmail(name, serviceID string) (string, string) {
	subject := fmt.Sprintf("Service Request Completed — %s", serviceID)
	body := Greeting(name) +
		Paragraph("Your automated service request has been executed and marked as completed.") +
		DetailTable([]DetailRow{
			{Label: "Service", Value: serviceID},
			{Label: "Status", Value: "Completed"},
		}) +
		Signature("MLSC SVEC Automation System")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Service %s completed.", serviceID),
		BadgeText:   "Completed",
		BadgeBg:     "#DCFCE7",
		BadgeColor:  BrandSuccess,
		Eyebrow:     "Automation Services",
		Headline:    "Your request is complete",
		AccentColor: BrandSuccess,
		BodyHTML:    body,
	})
}

func AtsPaymentAdminAlertEmail(email, utr string) (string, string) {
	subject := "[ATS Verification] New UTR Payment Submitted"
	body := Paragraph("A student submitted a UPI payment reference to unlock an ATS Resume Analyzer credit.") +
		DetailTable([]DetailRow{
			{Label: "Student Email", Value: email},
			{Label: "UTR / Ref", Value: utr, Mono: true},
			{Label: "Amount", Value: "INR 149.00"},
		})

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("ATS UTR %s awaiting verification.", utr),
		BadgeText:   "Verification Needed",
		BadgeBg:     "#FEF3C7",
		BadgeColor:  BrandWarning,
		Eyebrow:     "ATS Analyzer",
		Headline:    "New ATS payment reference",
		AccentColor: BrandWarning,
		BodyHTML:    body,
		CTALabel:    "Review in Admin Panel",
		CTAURL:      "https://mlscsvec.com/admin",
	})
}

func AtsPaymentResultEmail(email, utr string, approved bool) (string, string) {
	if approved {
		subject := "ATS Credits Unlocked — Payment Verified"
		body := Paragraph("Your payment reference has been verified, and 1 new ATS Resume Analyzer credit has been added to your account.") +
			DetailTable([]DetailRow{
				{Label: "Account", Value: email},
				{Label: "UTR / Ref", Value: utr, Mono: true},
				{Label: "Status", Value: "Approved"},
			}) +
			Signature("MLSC SVEC Tech Team")

		return subject, RenderLayout(LayoutOptions{
			Preheader:   "Your ATS Resume Analyzer credit is ready to use.",
			BadgeText:   "Approved",
			BadgeBg:     "#DCFCE7",
			BadgeColor:  BrandSuccess,
			Eyebrow:     "ATS Analyzer",
			Headline:    "Payment verified — credit unlocked",
			AccentColor: BrandSuccess,
			BodyHTML:    body,
			CTALabel:    "Analyze Resume",
			CTAURL:      "https://mlscsvec.com/services",
		})
	}

	subject := "ATS Payment Verification Failed"
	body := Paragraph("We could not match the submitted UTR number with our records. Please double-check your bank receipt and resubmit, or contact support.") +
		DetailTable([]DetailRow{
			{Label: "Account", Value: email},
			{Label: "UTR / Ref", Value: utr, Mono: true},
			{Label: "Status", Value: "Rejected"},
		}) +
		Signature("MLSC SVEC Tech Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   "We could not verify your ATS payment reference.",
		BadgeText:   "Not Verified",
		BadgeBg:     "#FEE2E2",
		BadgeColor:  BrandDanger,
		Eyebrow:     "ATS Analyzer",
		Headline:    "Payment verification failed",
		AccentColor: BrandDanger,
		BodyHTML:    body,
	})
}

func AtsReportEmail(name, companyName, reportHTML string) (string, string) {
	subject := fmt.Sprintf("ATS Resume Evaluation Report — %s", companyName)
	body := Greeting(name) +
		Paragraph(fmt.Sprintf("Your tailored ATS evaluation report for %s is ready below.", companyName)) +
		`<div style="margin:20px 0;padding:18px;border-radius:10px;background-color:#0F172A;color:#E2E8F0;font-size:14px;line-height:22px;">` +
		reportHTML +
		`</div>` +
		Signature("MLSC SVEC Career Tools")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Your ATS resume report for %s is ready.", companyName),
		BadgeText:   "Report Ready",
		Eyebrow:     "ATS Resume Analyzer",
		Headline:    "Evaluation for " + companyName,
		AccentColor: BrandPrimary,
		BodyHTML:    body,
	})
}

// -----------------------------------------------------------------------------
// Additional lifecycle, security, onboarding, and recruitment email templates
// -----------------------------------------------------------------------------

func WelcomeEmail(name, communityURL string) (string, string) {
	if strings.TrimSpace(communityURL) == "" {
		communityURL = "https://mlscsvec.com/community"
	}
	subject := "Welcome to MLSC SVEC!"
	body := Greeting(name) +
		Paragraph("Thank you for joining the Microsoft Learn Student Chapter at Sri Vasavi Engineering College. Your account is ready — explore upcoming workshops, hackathons, study tracks, and community discussions.") +
		DetailTable([]DetailRow{
			{Label: "Chapter", Value: "MLSC SVEC"},
			{Label: "Account Status", Value: "Active"},
		}) +
		Signature("MLSC SVEC Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   "Welcome to MLSC SVEC — your account is ready.",
		BadgeText:   "Welcome",
		Eyebrow:     "Getting Started",
		Headline:    "Glad to have you with us!",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Explore Community",
		CTAURL:      communityURL,
	})
}

func AdminLoginAlertEmail(name, email, role, loginTime, clientIP string) (string, string) {
	subject := "New Admin Sign-In Detected — MLSC SVEC"
	rows := []DetailRow{
		{Label: "Account", Value: email},
		{Label: "Role", Value: role},
		{Label: "Time (UTC)", Value: loginTime},
	}
	if strings.TrimSpace(clientIP) != "" {
		rows = append(rows, DetailRow{Label: "IP Address", Value: clientIP, Mono: true})
	}
	body := Greeting(name) +
		Paragraph("A new sign-in to the MLSC SVEC Admin Portal was just completed using your Google account. If this was you, no action is needed.") +
		DetailTable(rows) +
		CalloutBox("Didn't recognize this sign-in?", "Immediately contact the Super Admin and review your Google account security activity.", BrandWarning, "#FFFBEB") +
		Signature("MLSC SVEC Security")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   "A new admin portal sign-in was detected on your account.",
		BadgeText:   "Security Alert",
		BadgeBg:     "#EFF6FC",
		BadgeColor:  BrandPrimary,
		Eyebrow:     "Admin Portal",
		Headline:    "New sign-in to your account",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Open Admin Portal",
		CTAURL:      "https://mlscsvec.com/admin",
	})
}

func OnboardingCompletedEmail(name, role, profileURL string) (string, string) {
	subject := "Your MLSC SVEC Team Profile Is Live!"
	body := Greeting(name) +
		Paragraph("Congratulations! Your onboarding is complete and your official MLSC SVEC team profile is now active and visible on the chapter roster.") +
		DetailTable([]DetailRow{
			{Label: "Member", Value: name},
			{Label: "Role", Value: dashIfEmpty(role)},
			{Label: "Status", Value: "Active"},
		}) +
		Signature("MLSC SVEC Leadership")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   "Your official MLSC SVEC team profile is now live.",
		BadgeText:   "Profile Live",
		BadgeBg:     "#DCFCE7",
		BadgeColor:  BrandSuccess,
		Eyebrow:     "Team Onboarding",
		Headline:    "You're officially on the roster!",
		AccentColor: BrandSuccess,
		BodyHTML:    body,
		CTALabel:    "View Your Profile",
		CTAURL:      profileURL,
	})
}

func EventRegistrationEmail(name, eventTitle, date, timeStr, venue, regID string, amount float64, eventURL string) (string, string) {
	subject := fmt.Sprintf("Registration Confirmed — %s", eventTitle)
	amountLabel := "Free"
	if amount > 0 {
		amountLabel = fmt.Sprintf("INR %.2f (Paid)", amount)
	}
	body := Greeting(name) +
		Paragraph(fmt.Sprintf("Your seat for %s is confirmed! Keep your registration reference handy for quick QR check-in at the venue.", eventTitle)) +
		DetailTable([]DetailRow{
			{Label: "Event", Value: eventTitle},
			{Label: "Date", Value: date},
			{Label: "Time", Value: timeStr},
			{Label: "Venue", Value: venue},
			{Label: "Registration ID", Value: regID, Mono: true},
			{Label: "Fee", Value: amountLabel},
		}) +
		Signature("MLSC SVEC Events Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("You're registered for %s.", eventTitle),
		BadgeText:   "Confirmed",
		BadgeBg:     "#DCFCE7",
		BadgeColor:  BrandSuccess,
		Eyebrow:     "Event Registration",
		Headline:    "You're in for " + eventTitle + "!",
		AccentColor: BrandSuccess,
		BodyHTML:    body,
		CTALabel:    "View Event Page",
		CTAURL:      eventURL,
	})
}

func ApplicationReceivedEmail(name, refID, techDomain, trackURL string) (string, string) {
	subject := fmt.Sprintf("Application Received — Ref %s", refID)
	body := Greeting(name) +
		Paragraph("Thank you for applying to join MLSC SVEC. We have received your application and assigned a unique reference ID so you can track your progress anytime.") +
		DetailTable([]DetailRow{
			{Label: "Reference ID", Value: refID, Mono: true},
			{Label: "Domain", Value: dashIfEmpty(techDomain)},
			{Label: "Status", Value: "Received"},
		}) +
		Signature("MLSC SVEC Recruitment Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Your MLSC SVEC application (%s) has been received.", refID),
		BadgeText:   "Received",
		Eyebrow:     "Recruitment",
		Headline:    "We got your application!",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Track Application Status",
		CTAURL:      trackURL,
	})
}

func ApplicationStatusEmail(name, refID, statusLabel, note, trackURL string) (string, string) {
	accent := BrandPrimary
	bg := "#EFF6FC"
	switch strings.ToLower(strings.TrimSpace(statusLabel)) {
	case "hired", "selected", "accepted":
		accent = BrandSuccess
		bg = "#DCFCE7"
	case "rejected":
		accent = BrandDanger
		bg = "#FEE2E2"
	case "shortlisted", "interviewed":
		accent = BrandWarning
		bg = "#FEF3C7"
	}
	subject := fmt.Sprintf("Application Update: %s — Ref %s", statusLabel, refID)
	body := Greeting(name) +
		Paragraph("There is an update on your MLSC SVEC recruitment application.") +
		DetailTable([]DetailRow{
			{Label: "Reference ID", Value: refID, Mono: true},
			{Label: "Current Status", Value: statusLabel},
		})
	if strings.TrimSpace(note) != "" {
		body += CalloutBox("Note from Recruitment Team", note, accent, bg)
	}
	body += Signature("MLSC SVEC Recruitment Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Application %s status updated to %s.", refID, statusLabel),
		BadgeText:   statusLabel,
		BadgeBg:     bg,
		BadgeColor:  accent,
		Eyebrow:     "Application Update",
		Headline:    "Status: " + statusLabel,
		AccentColor: accent,
		BodyHTML:    body,
		CTALabel:    "View Application Status",
		CTAURL:      trackURL,
	})
}

func InterviewScheduledEmail(name, domain, date, timeStr, locationOrLink string) (string, string) {
	subject := fmt.Sprintf("Interview Scheduled — %s Domain", domain)
	cta := ""
	if isSafeURL(locationOrLink) {
		cta = locationOrLink
	}
	body := Greeting(name) +
		Paragraph("You have been scheduled for an interview with the MLSC SVEC panel. Please be ready 5 minutes prior to your slot.") +
		DetailTable([]DetailRow{
			{Label: "Domain", Value: domain},
			{Label: "Date", Value: date},
			{Label: "Time", Value: timeStr},
			{Label: "Venue / Link", Value: locationOrLink},
		}) +
		Signature("MLSC SVEC Recruitment Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Your %s interview is scheduled for %s.", domain, date),
		BadgeText:   "Scheduled",
		Eyebrow:     "Interview Invitation",
		Headline:    "Your interview slot is confirmed",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Join Interview",
		CTAURL:      cta,
	})
}

func BugReportEmail(name, ticketID, title string, resolved bool) (string, string) {
	if resolved {
		subject := fmt.Sprintf("Issue Resolved — %s", title)
		body := Greeting(name) +
			Paragraph("The issue you reported has been resolved by our engineering team. Thank you for helping keep MLSC SVEC reliable.") +
			DetailTable([]DetailRow{
				{Label: "Ticket ID", Value: ticketID, Mono: true},
				{Label: "Issue", Value: title},
				{Label: "Status", Value: "Resolved"},
			}) +
			Signature("MLSC SVEC Engineering Team")

		return subject, RenderLayout(LayoutOptions{
			Preheader:   fmt.Sprintf("Ticket %s has been resolved.", ticketID),
			BadgeText:   "Resolved",
			BadgeBg:     "#DCFCE7",
			BadgeColor:  BrandSuccess,
			Eyebrow:     "Issue Tracker",
			Headline:    "Your reported bug is fixed",
			AccentColor: BrandSuccess,
			BodyHTML:    body,
			CTALabel:    "View Issue Tracker",
			CTAURL:      "https://mlscsvec.com/issue-tracker",
		})
	}

	subject := fmt.Sprintf("Bug Report Received — %s", title)
	body := Greeting(name) +
		Paragraph("Thanks for reporting this issue. Our team has logged your ticket and will notify you once it is resolved.") +
		DetailTable([]DetailRow{
			{Label: "Ticket ID", Value: ticketID, Mono: true},
			{Label: "Issue", Value: title},
			{Label: "Status", Value: "Open"},
		}) +
		Signature("MLSC SVEC Engineering Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Ticket %s opened for review.", ticketID),
		BadgeText:   "Ticket Opened",
		BadgeBg:     "#FEF3C7",
		BadgeColor:  BrandWarning,
		Eyebrow:     "Issue Tracker",
		Headline:    "We received your bug report",
		AccentColor: BrandWarning,
		BodyHTML:    body,
		CTALabel:    "Track Issue",
		CTAURL:      "https://mlscsvec.com/issue-tracker",
	})
}

func RoleUpdatedEmail(name, newRole, domain string) (string, string) {
	subject := "Your MLSC SVEC Role Has Been Updated"
	rows := []DetailRow{
		{Label: "Member", Value: name},
		{Label: "New Role", Value: newRole},
	}
	if strings.TrimSpace(domain) != "" {
		rows = append(rows, DetailRow{Label: "Domain", Value: domain})
	}
	body := Greeting(name) +
		Paragraph("An administrator has updated your access role on the MLSC SVEC platform. Your new permissions take effect on your next sign-in.") +
		DetailTable(rows) +
		Signature("MLSC SVEC Administration")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   fmt.Sprintf("Your MLSC SVEC role is now %s.", newRole),
		BadgeText:   "Access Update",
		Eyebrow:     "Account Permissions",
		Headline:    "Your role has been updated",
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    "Open Portal",
		CTAURL:      "https://mlscsvec.com/admin",
	})
}

func AnnouncementEmail(title, message, ctaLabel, ctaURL string) (string, string) {
	subject := fmt.Sprintf("MLSC SVEC — %s", title)
	body := Paragraph(message) + Signature("MLSC SVEC Team")

	return subject, RenderLayout(LayoutOptions{
		Preheader:   title,
		BadgeText:   "Announcement",
		Eyebrow:     "Community Update",
		Headline:    title,
		AccentColor: BrandPrimary,
		BodyHTML:    body,
		CTALabel:    ctaLabel,
		CTAURL:      ctaURL,
	})
}
