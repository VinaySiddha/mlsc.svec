---
title: 'APIs & Backend Services'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '05-apis-and-backend-services'
description: 'Complete technical reference for the Go 1.23 REST API (18 modules, 126+ routes), authentication tiers, Cashfree webhooks, and remaining Next.js edge proxies.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# APIs & Backend Services

All core backend logic lives in the **Go 1.23 microservice (`backend-go/`)**, built on **Chi v5**.
In development, browse and test every live endpoint interactively via Swagger UI at **`http://127.0.0.1:8080/docs`** (`/openapi.json` is auto-discovered using `chi.Walk`). In production (`APP_ENV=production`), `/docs` is disabled unless `ENABLE_DOCS=true`.

---

## 1. Go Router Authentication Tiers

| Router Group | Middleware | Who Can Call It |
|---|---|---|
| `r.V1` (`/v1/*`) | CORS, RequestLogger, Security headers | Public callers (rate/size-limited, validated inputs) |
| `r.Auth` (`/v1/*`) | `Authenticator.RequireAuth` | Any verified Firebase ID token **or** HS256 `session` JWT |
| `r.Admin` (`/v1/admin/*`) | `RequireAuth` + `RequireRole(...)` | Explicitly scoped admin/panel roles per module |

---

## 2. Go Microservice Module Map (`backend-go/internal/modules/`)

| Module | Key Public (`r.V1`) & Auth (`r.Auth`) Endpoints | Key Admin (`r.Admin`) Endpoints |
|---|---|---|
| **`auth`** | `POST /v1/auth/admin-google`, `POST /v1/auth/logout`, `GET /v1/auth/me` (`r.Auth`) | — |
| **`events`** | `GET /v1/events`, `GET /v1/events/{id}`, `POST /v1/events/{id}/register` | `GET/POST/PUT/DELETE /v1/admin/events`, `GET/DELETE .../registrations`, `PATCH .../check-in`, `GET .../export?format=xlsx|csv`, `POST .../reminders|feedback` |
| **`applications`** | `GET /v1/applications/hiring-status`, `GET /v1/applications/deadline`, `GET /v1/applications/track/{id}`, `POST /v1/applications`, `POST /v1/applications/internal` | `GET/PATCH/DELETE /v1/admin/applications/{id}`, `POST .../review`, `PATCH .../attendance|recommend|status`, `POST .../bulk-status|bulk-ids|bulk-csv|sync-reviewed|finalize|clean-chapter`, `GET .../analytics|hired|interview-analytics|panels` |
| **`team`** | `GET /v1/team?chapter=`, `GET /v1/team/categories`, `GET /v1/team/members/{id}`, `GET/POST /v1/team/onboard/{token}` | `POST/PUT/DELETE /v1/admin/team/categories`, `GET /v1/admin/team/members`, `POST /v1/admin/team/invite|import|bulk-resend|bulk-edit-links`, `PUT /v1/admin/team/members/{id}`, `POST .../resend-invite|edit-link` |
| **`payments`** | `GET /v1/payments/settings`, `POST /v1/payments/cashfree/order`, `GET /v1/payments/cashfree/verify/{orderId}`, `POST /v1/payments/cashfree/webhook`, `POST /v1/payments/mlsc/initiate|manual`, `GET /v1/payments/mlsc/verify/{orderId}`, `POST /v1/payments/event/order`, `GET /v1/payments/mlsc` (`r.Auth`, own-email scoped for non-admins) | `PUT /v1/admin/payments/settings`, `GET /v1/admin/payments/summary`, `GET/PATCH /v1/admin/payments/{kind}`, `POST .../mlsc/{orderId}/approve|reject|refund`, `POST .../donations/{id}/resend-invoice` |
| **`operations`** | `GET /v1/operations/health`, `POST /v1/operations/logs|bugs|contact|contributors|pull-requests|services`, `POST /v1/operations/bugs/{id}/upvote|comments|reopen`, `POST /v1/operations/contributors/{id}/resubmit` | `GET /v1/admin/operations/logs` (**unified classified logs**), `GET /v1/admin/operations/{feed}`, `PATCH .../{feed}/{id}/status`, `POST .../contributors/{id}/approve|request-details`, `POST .../pull-requests/{id}/merge`, `POST .../services/{id}/execute` |
| **`settings`** | `GET /v1/settings/public` (includes live `chapterCounts`) | `GET /v1/admin/settings`, `PATCH /v1/admin/settings/active-chapter`, `PATCH /v1/admin/settings/chapter` |
| **`users`** | — | `GET /v1/admin/users`, `GET /v1/admin/users/{id}`, `GET /v1/admin/users/profile?identifier=`, `PATCH .../role|status`, `GET /v1/admin/command-palette` |
| **`ats`** | `POST /v1/ats/attempts|analyze|payments`, `GET /v1/ats/attempts/me` (`r.Auth`) | `GET /v1/admin/ats/requests`, `POST /v1/admin/ats/payments/{id}/verify` |
| **`ai`** | `POST /v1/ai/ats-analyze` (`r.Auth`) | `POST /v1/admin/ai/candidate-insights` |
| **`home`** | `GET /v1/home` | `DELETE /v1/admin/home/{section}/{id}` |
| **`notifications`** | `GET /v1/notifications` | `POST /v1/admin/notifications`, `POST /v1/admin/notifications/email`, `DELETE /v1/admin/notifications/{id}` |
| **`community`** | `GET /v1/community/posts` | `DELETE /v1/admin/community/posts/{id}` |
| **`quizzes`** | `GET /v1/quizzes/daily`, `GET /v1/quizzes/leaderboard` | `DELETE /v1/admin/quizzes/{id}` |
| **`jobs`** | `GET /v1/jobs` | — |
| **`profile`** | `GET /v1/profile/{username}`, `GET /v1/profile/me/activity` (`r.Auth`) | — |
| **`storage`** | — | `POST /v1/admin/storage/upload`, `DELETE /v1/admin/storage/object` |
| **`health`** | Health/readiness checks | — |

---

## 3. Cashfree Payment Integration & Security

- **API Version:** `2023-08-01` (`https://api.cashfree.com/pg` in `production`, `https://sandbox.cashfree.com/pg` in `sandbox`).
- **`customer_id` Sanitization:** Cashfree rejects dots (`.`) and `+` in `customer_id` with HTTP 400. `sanitizeCustomerID()` in `backend-go/internal/modules/payments/module.go` strips any character outside `[a-zA-Z0-9_-]` and caps length at 48 characters.
- **Webhook Verification:** `VerifyCashfreeSignature()` verifies `HMAC-SHA256(timestamp + rawBody, secret)` using constant-time `hmac.Equal`.
- **Error Transparency:** Non-2xx Cashfree responses extract safe `{ message, code }` fields via `extractCashfreeError()` and emit structured `slog.Warn("cashfree_create_order_failed", ...)` logs without ever logging client secrets.

---

## 4. Universal Frontend Go SDK (`src/lib/go-client/`)

All Next.js UI & Server Components call Go through `src/lib/go-client/` (`core.ts`, `auth.ts`, `events.ts`, `applications.ts`, `team.ts`, `payments.ts`, `operations.ts`, `content.ts`, `profile.ts`, `admin-hub.ts`):

- **Base URL resolution:** Uses `GO_API_URL || NEXT_PUBLIC_GO_API_URL` on the server (SSR) and `NEXT_PUBLIC_GO_API_URL` in the browser.
- **Token propagation:**
  - **SSR (`typeof window === 'undefined'`):** Reads the `session` cookie and attaches **both** `Authorization: Bearer <token>` and `Cookie: session=<token>` so reverse proxies never drop auth headers.
  - **Browser:** Reads `localStorage.mlsc_admin_token` first, then `document.cookie` (`session`), then Firebase `auth.currentUser.getIdToken()`.
- **Timeout & Error handling:** Every request carries `AbortSignal.timeout(15_000)` and `cache: 'no-store'`, returning discriminated `{ ok: true, data } | { ok: false, status, error }` unions.

---

## 5. Remaining Next.js Edge Routes (`src/app/api/`)

All legacy Next.js backend routes (`api/auth`, `api/create-panels`, `api/admin`, `api/storage`) and `src/app/actions/` have been deleted. Only **3 lightweight proxies** remain:

| Route | Purpose | Security & Caching |
|---|---|---|
| `GET /api/image?url=...` | Streaming HTTPS image proxy | SSRF host allowlist, redirect re-validation, 10 MB cap, rate-limited (120 req/min/IP), `s-maxage=2592000, immutable` |
| `/api/quiz` | Proxies optional quiz backend (`BACKEND_URL`) | Path validated |
| `/api/roadmap` | Proxies optional roadmap backend (`BACKEND_URL`) | `encodeURIComponent` on path params |

---

## 6. Transactional Email System (`backend-go/internal/platform/mailer/`)

- **Transport:** Gmail STARTTLS (`smtp.gmail.com:587`), display name **`MLSC SVEC`**, CRLF header sanitization.
- **Templates:** **27** responsive, table-based HTML templates in `templates.go` using **`Google Sans`** (with `'Roboto', 'Segoe UI', Helvetica, Arial, sans-serif` fallback) and **`JetBrains Mono`** for IDs/UTRs, XSS-escaped inputs, `isSafeURL()` link validation, and `© 2027 MLSC SVEC` footer.
- **Key triggers:** Admin login alerts, event registration confirmations, reminders & feedback requests, application received & status updates, team onboarding invites & Digital ID completion, payment receipts/approvals/refunds, bug report tickets, contributor/PR updates, ATS reports.
