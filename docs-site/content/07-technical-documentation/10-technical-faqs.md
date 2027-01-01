---
title: 'Technical FAQs'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '10-technical-faqs'
description: 'Accurate technical answers covering the Go microservice, JWT authentication, ADC vs service-account.json, Cashfree, and SEO/CDN.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Technical FAQs

---

### Q: Why did MLSC SVEC migrate backend APIs from Next.js Server Actions to Go?
**A:** Separating the Next.js 16 UI from the Go 1.23 microservice (`backend-go/`) eliminated `firebase-admin` / Genkit cold-start bloat and SSR `500` errors on Firebase App Hosting, dramatically reduced Cloud Run memory usage (`minInstances: 0` distroless container), and created one auditable, Swagger-documented REST API (`/v1/*`) shared across SSR, browser clients, and future apps.

---

### Q: What is the role of `JWT_SECRET` in this architecture?
**A:** After Firebase Auth verifies a Google or Email/Password login, Go signs a **24-hour HS256 `session` JWT** containing `{ uid, role, username, email, domain, iat, exp }`. Next.js `src/proxy.ts` checks that signature in `<1ms` on every `/admin/*` request without hitting Firestore, and Go verifies the same JWT on `/v1/admin/*` API calls. **Both services must use the exact same `JWT_SECRET` from Secret Manager.**

---

### Q: Do we need `service-account.json` on Cloud Run / Firebase App Hosting?
**A:** **No.** `service-account.json` is strictly for **local development** (loaded via `GOOGLE_APPLICATION_CREDENTIALS`). On Cloud Run / Firebase App Hosting, `backend-go` connects to Firestore, Auth, and Storage automatically via **Application Default Credentials (ADC)**. `backend-go/.dockerignore` blocks `.env*` and `service-account*.json` from ever entering the container image.

---

### Q: Should we create a second Firebase Web App for `backend-go`?
**A:** **No.** Only the Next.js frontend uses the Firebase Web App (`1:376409105264:web:fe8daa1d8724e7d13e25b5`). `backend-go` is a server-side API that talks directly to `mlsc-30` via ADC.

---

### Q: Why does `https://mlscsvec.com/events` return `308` to `/events/`?
**A:** `next.config.mjs` sets `trailingSlash: true`. All canonical URLs, `sitemap.ts`, and `robots.ts` use trailing slashes consistently so crawlers index the canonical `200 OK` route directly.

---

### Q: Where can I inspect every Go API endpoint interactively?
**A:** Start Go locally (`cd backend-go && go run ./cmd/api`) and open **`http://127.0.0.1:8080/docs`** (Swagger UI with Bearer token authorization). OpenAPI JSON is served at `/openapi.json`. Both are disabled in production unless `ENABLE_DOCS=true`.

---

### Q: Where do I view all logs in one place?
**A:** Sign in as `admin` or `super_admin` and open **`/admin/operations/logs`**. It aggregates and classifies records across 7 Firestore collections (`systemLogs`, `bugReports`, `communityReports`, `contactMessages`, `contributions`, `pullRequests`, `serviceRequests`) with search, severity filters, JSON metadata view, and CSV export.

---

### Q: Why does randomizing LLM parameters (`temperature`, `topP`) NOT improve AI security?
**A:** Randomizing LLM parameters only makes scoring/JSON outputs inconsistent and unreliable. Real AI security relies on server-only API keys, authentication + rate limiting, input length/MIME caps, prompt-injection delimiters, and strict schema validation — never letting AI output trigger privileged mutations directly.

---

### Q: Where should security vulnerabilities be reported?
**A:** Report privately to the Technical Lead / Super Admin via the club's official security contact (refer to `SECURITY.md` in the repository root). Never post secrets, tokens, or exploit steps in public issues or chats.
