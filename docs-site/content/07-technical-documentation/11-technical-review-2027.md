---
title: 'Technical Review & Audit Report (2027)'
status: 'published'
author:
  name: 'MLSC SVEC Engineering Review'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '11-technical-review-2027'
description: 'Full engineering audit of the MLSC SVEC monorepo: resolved critical bugs, documentation drift eliminated, and prioritized backlog.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Technical Review & Audit Report (2027)

This review audits the live **MLSC SVEC** monorepo (`mlsc.svec`) across backend Go services, Next.js 16 frontend, Firebase App Hosting / Cloud Run deployment, SEO/CDN, and `docs-site` accuracy.

---

## 1. Executive Summary

| Domain | Status | Key Highlights |
|---|---|---|
| **Backend Architecture (`backend-go/`)** | ✅ Production Live | 18 modular Go packages, distroless container, ADC connected (`dbStatus`, `aiStatus`, `mailStatus` all `operational`), `go vet`/`test`/`build` green |
| **Auth & Session Security** | ⚠️ Action Required (Console) | Code hardened (`Bearer` on SSR + browser `localStorage`, trimmed `JWT_SECRET`, `auth_rejected` logs). **Must remove plain-text `JWT_SECRET` override on `mlsc` in App Hosting Console.** |
| **Payments (`payments`)** | ✅ Code Fixed (Rollout Pending) | Fixed Cashfree HTTP 400 (`customer_id` sanitization for `.` / `+`), exposed safe Cashfree error details, added unit tests. Constant-time HMAC-SHA256 webhook verification confirmed. |
| **Unified Observability** | ✅ Complete | `/admin/operations/logs` merges & classifies 7 Firestore collections with search, severity filters, CSV export, and unit tests. |
| **SEO, Sitemap & CDN** | ✅ Complete | Replaced stale `next-sitemap` with dynamic App Router `sitemap.ts`, `robots.ts`, `manifest.ts`; added edge `Cache-Control`, AVIF/WebP, ISR (`revalidate = 300/3600`), valid Schema.org `@graph`, per-page canonicals. |
| **Documentation (`docs-site/`)** | ✅ Overhauled | Rewrote all 10 `07-technical-documentation/` docs + `08-projects/03-main-web-portal.md` + `11-handover-and-continuity/03-technical-handover.md` + `README.md` to eliminate Genkit/Razorpay/Cloudflare drift. |

---

## 2. Critical Issues Found & Resolved

1. **Auth Redirect Loop (`ERR_JWS_SIGNATURE_VERIFICATION_FAILED`):**
   - *Verified in Cloud Run logs:* `backend-go` reads `JWT_SECRET:latest` from Secret Manager while `mlsc` had a plain-text env var override.
   - *Code fix:* Normalized `JWT_SECRET` trimming in `src/proxy.ts`, sent `Authorization: Bearer` on SSR in `src/lib/go-client/core.ts`, added `localStorage` token sync in `auth.ts`, and logged safe reject reasons in Go (`auth.go`).
2. **Payment `502 Bad Gateway` (`cashfree returned HTTP 400`):**
   - *Verified live:* `customer_id` only replaced `@` with `_`, leaving dots (`.`) and `+` rejected by Cashfree `2023-08-01`.
   - *Fix:* Added `sanitizeCustomerID()` & `extractCashfreeError()` in `module.go` and `extra.go`, covered by unit tests in `module_test.go`.
3. **Unauthenticated PII Exposure on `GET /v1/payments/mlsc`:**
   - *Fix:* Moved route under `r.Auth` and restricted non-admins to their own email.
4. **`/admin/applications` Runtime Crash (`statuses['Received']`):**
   - *Fix:* Aligned `getApplications()` `filterCounts` shape in `src/lib/go-client/applications.ts` and hardened `safeCounts` in `src/components/admin-filters.tsx`.
5. **SEO Indexing & Sitemap Blind Spots:**
   - *Fix:* Removed root `alternates.canonical` from `src/app/layout.tsx`, removed double `| MLSC X SVEC` titles, replaced `logo.png` (`256×256`) with `mlsc-preview.png` (`1200×1200`), and replaced static `public/sitemap.xml` (missing `/events/`, `/team/`, `/schedule/`, `/apply/`) with dynamic `src/app/sitemap.ts`.
6. **Silent `next.config.mjs` Cache-Header Regex Bug:**
   - *Verified with `next/dist/compiled/path-to-regexp`:* Escaped `\\.` failed to match `/logo.png`; replaced with `/:path*.:ext(png|jpg|jpeg|webp|avif|svg|ico|woff2|ttf)`.

---

## 3. Prioritized Engineering Backlog (Recommended Next)

| Priority | Item | Why It Matters |
|---|---|---|
| **P0** | Remove plain-text `JWT_SECRET` override on `mlsc` & rotate any credentials previously pasted in chat | Fixes live admin login redirect loop immediately and closes secret-exposure risk. |
| **P0** | Commit & audit `firestore.rules` and `storage.rules` (currently referenced in `firebase.json` but absent in repo root) | Prevents accidental open client-side reads/writes bypassing Go RBAC. |
| **P1** | Compress `public/flask.png` (**9.4 MB**) and `public/blueday.png` (**4.6 MB**) to WebP (~200 KB) | Massive LCP and bandwidth win on `/events/`. |
| **P1** | Add IP rate limiting on public Go write endpoints (`POST /v1/operations/logs`, `bugs/{id}/upvote`, `/v1/ats/analyze`) | Protects Firestore write quota and Gemini API spend from spam/abuse. |
| **P1** | Update `docs-site` legacy root markdown files (`CLOUDFLARE_*.md`, `DEPLOYMENT_READY.md`) or archive them | Prevents new contributors from following deprecated Cloudflare deployment steps. |
| **P2** | Migrate remaining direct client Firestore listeners (`SiteHeader` ticker, `ContributorsPage`, `OperationsCenter`) to Go API + polling/SSE | Enables locking down `firestore.rules` to deny-all for public/admin collections. |
| **P2** | Remove unused npm dependencies (`firebase-admin`, `genkit`, `@genkit-ai/googleai`, `nodemailer`, `postgres`, `@aws-sdk/*`, `next-sitemap`) from root `package.json` | Cuts `npm install` time, attack surface, and Docker build size significantly. |
| **P2** | Fix `inviteTeamMember()` default chapter in `src/lib/go-client/team.ts` (`'3.0'` → `'4.0'`) | Aligns fallback with active Chapter `4.0`. |
| **P2** | Remove stale `.next/types/validator.ts` entries via clean `npm run build` | Eliminates the 4 obsolete TS2307 diagnostics from deleted legacy API routes. |
