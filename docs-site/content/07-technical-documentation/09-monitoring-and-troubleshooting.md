---
title: 'Monitoring, Logging & Troubleshooting'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '09-monitoring-and-troubleshooting'
description: 'Unified classified logs viewer, Cloud Run diagnostics, and verified production troubleshooting playbooks.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Monitoring, Logging & Troubleshooting

---

## 1. Observability Stack

| Tool | URL / Command | What It Shows |
|---|---|---|
| **Unified Classified Logs** | `https://mlscsvec.com/admin/operations/logs` | Aggregates 7 Firestore collections (`systemLogs`, `bugReports`, `communityReports`, `contactMessages`, `contributions`, `pullRequests`, `serviceRequests`) with category pills, severity badges, search, JSON metadata inspector, and CSV export. |
| **Go Health Endpoint** | `GET /v1/operations/health` | Real-time status for Firestore (`dbLatency`), Gemini AI (`aiStatus`), and Gmail SMTP (`mailStatus`). |
| **Backend Cloud Run Logs** | `gcloud.cmd run services logs read backend-go --project=mlsc-30 --region=us-central1 --limit=40` | HTTP request logs, `auth_rejected` reasons, `cashfree_create_order_failed` details, panics. |
| **Frontend Cloud Run Logs** | `gcloud.cmd run services logs read mlsc --project=mlsc-30 --region=us-central1 --limit=40` | SSR logs, `[proxy]` JWT rejection reasons (`ERR_JWS_SIGNATURE_VERIFICATION_FAILED`, `ERR_JWT_EXPIRED`). |
| **Google Analytics 4** | GA4 property `G-N2QXBXX4J4` | Public traffic, engagement, and conversion funnels. |

---

## 2. Verified Production Troubleshooting Playbooks

| Symptom | Exact Root Cause | Fix |
|---|---|---|
| **Admin login says "Welcome, [Name]" then stays on / returns to `/login/`** | `mlsc` logs `[proxy] session JWT rejected: ERR_JWS_SIGNATURE_VERIFICATION_FAILED`. Usually caused by a **plain-text `JWT_SECRET` override** on `mlsc` in App Hosting UI differing from `backend-go`'s Secret Manager `JWT_SECRET:latest`, or an old `HttpOnly` `session` cookie blocking `document.cookie`. | 1. Delete plain-text `JWT_SECRET` override on `mlsc` in Firebase Console → App Hosting → `mlsc` → Settings → Environment.<br>2. Grant access: `firebase.cmd apphosting:secrets:grantaccess JWT_SECRET --backend mlsc --project mlsc-30`.<br>3. Delete browser `session` cookie once and re-login. |
| **`Error loading events: Unauthorized: valid session required.`** | SSR `goFetch` missing bearer header, mismatched `JWT_SECRET`, or expired token. | Confirm `src/lib/go-client/core.ts` sends both `Authorization: Bearer` and `Cookie: session=`, confirm `JWT_SECRET` matches across services, and check `auth_rejected` in `backend-go` logs. |
| **Cashfree checkout returns `502 Bad Gateway`** | Upstream Cashfree API rejected the order request (e.g., invalid `customer_id` containing `.` or `+`, or sandbox keys used with `CASHFREE_MODE=production`). | Check the returned JSON `error` field (Go now extracts Cashfree's exact `message` & `code`) and `cashfree_create_order_failed` in Cloud Run logs. Confirm `sanitizeCustomerID()` is deployed and `CASHFREE_MODE` matches your key prefix (`cfsk_ma_prod_` = `production`). |
| **Browser CORS error on `*.hosted.app` preview URL** | Only `https://mlscsvec.com` and `https://www.mlscsvec.com` are allowed by default in `CORS_ALLOWED_ORIGINS`. | Update Cloud Run env var with `^@^` delimiter to include the preview origin. |
| **`/admin/applications` crashes: `Cannot read properties of undefined (reading 'Received')`** | `getApplications()` returned singular `filterCounts` keys instead of plural `statuses/branches/years/domains` + KPI counters. | Ensure latest `src/lib/go-client/applications.ts` and defensive `safeCounts` in `src/components/admin-filters.tsx` are deployed. |
| **Local `go run ./cmd/api` returns `401` on admin calls** | Stale `$env:JWT_SECRET` in PowerShell session overrides `.env`. | Run `Remove-Item Env:JWT_SECRET` and restart `go run ./cmd/api`. |
| **Windows `gcloud` fails with `running scripts is disabled`** | PowerShell execution policy blocks `.ps1` shims. | Invoke **`gcloud.cmd`**, **`firebase.cmd`**, and **`npm.cmd`** instead. |
| **Console notice: `...css was preloaded using link preload but not used`** | Standard Next.js 16 / Turbopack preload timing hint. | Harmless — does not break routing, login, or payments. |

---

## 3. Useful Diagnostic One-Liners

```powershell
# Compare JWT_SECRET binding sources safely (never prints secret values!)
gcloud.cmd run services describe mlsc --project=mlsc-30 --region=us-central1 --format="json(spec.template.spec.containers[0].env)"
gcloud.cmd run services describe backend-go --project=mlsc-30 --region=us-central1 --format="json(spec.template.spec.containers[0].env)"

# Verify live public routes & CORS preflight
curl.exe -I "https://mlscsvec.com/"
curl.exe -i -X OPTIONS "https://backend-go-376409105264.us-central1.run.app/v1/events" -H "Origin: https://mlscsvec.com" -H "Access-Control-Request-Method: POST"
```
