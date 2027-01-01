---
title: 'Data Privacy & Security Compliance'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '05-data-privacy-and-compliance'
description: 'PII protection rules, payment/token privacy controls, SSRF/XSS mitigations, and data retention guidelines.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Data Privacy & Security Compliance

MLSC SVEC collects student PII (names, emails, phone numbers, roll numbers, branches, payment records, resumes). Every technical and administrative workflow follows strict **data minimization and least-privilege** safeguards.

---

## 1. Implemented Technical Privacy Controls

| Control Area | Safeguard Implemented |
|---|---|
| **Payment PII (`GET /v1/payments/mlsc`)** | Secured behind `r.Auth`; non-admin callers can only read records matching their own verified email. |
| **Team Onboarding Tokens** | `onboardingToken` fields are stripped from public `GET /v1/team` responses in Go. |
| **Application Tracking (`/v1/applications/track/{id}`)** | Returns only safe public status fields (never internal panel scores, reviewer notes, or other applicants' data). |
| **Image Proxy (`/api/image`)** | HTTPS-only domain allowlist, blocks `localhost`/RFC1918/metadata IPs, re-validates after redirects, 10 MB size limit, 120 req/min/IP rate limit. |
| **Email Templates (`templates.go`)** | All dynamic values HTML-escaped; CTA URLs checked by `isSafeURL()`; CRLF headers stripped before SMTP send. |
| **Spreadsheet Exports (`.xlsx` / `.csv`)** | Cell values prefixed/neutralized against formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`). |
| **Cashfree Webhooks** | Constant-time `HMAC-SHA256(timestamp + rawBody, secret)` signature check via `hmac.Equal`. |
| **Docker & Git Hygiene** | `.dockerignore` blocks `.env*`, `service-account*.json`, `*.pem`, `*.key`; Go runs as `nonroot` in distroless Debian 12. |
| **HTTP Security Headers (`next.config.mjs`)** | `HSTS` (preload), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`. |
| **Auth Diagnostics** | `slog.Warn("auth_rejected", ...)` and `[proxy]` logs record only failure codes — never raw JWTs or secrets. |

---

## 2. Admin Handling Rules

- **Exported Sheets:** Delete downloaded registrant/applicant `.xlsx` or `.csv` files from personal laptops once check-in or reporting finishes.
- **No PII in Public Channels:** Never post spreadsheets, phone numbers, or UTR receipts in public WhatsApp groups or GitHub issues.
- **Data Deletion Requests:** Verified removal requests are executed by a `super_admin` in Firestore and documented in internal ops records.
- **Recommended Hardening (Tracked in 2027 Review):** Commit & audit deny-by-default `firestore.rules` and `storage.rules` (currently absent from repo root) and add IP rate limiting on public Go write endpoints.
