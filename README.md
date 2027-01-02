# MLSC X SVEC — Official Platform

Official web platform for the **Microsoft Learn Student Club at Sri Vasavi Engineering College (MLSC X SVEC)**.
Powering events, registrations, hiring workflows, chapter-scoped teams, Digital IDs, blog & study roadmaps, donations/payments, and a unified Admin Operations Center.

- **Live Website:** [https://mlscsvec.com](https://mlscsvec.com)
- **Backend API:** Go microservice on Google Cloud Run / Firebase App Hosting (`backend-go/`)
- **Project:** Firebase `mlsc-30`

---

## Architecture Overview

```text
Browser / Crawlers
   │
   ├──► Firebase App Hosting (`mlsc`) — Next.js 16 (App Router, TypeScript, Tailwind)
   │       • ISR/CDN caching (`revalidate`), dynamic `sitemap.xml`, `robots.txt`, `manifest.webmanifest`
   │       • Edge security & Cache-Control headers (`next.config.mjs`)
   │       • Auth gate & JWT verification (`src/proxy.ts`)
   │       • Universal Go SDK (`src/lib/go-client/`)
   │
   └──► Firebase App Hosting / Cloud Run (`backend-go`) — Go 1.23 + Chi v5
           • 18 modular domain packages (auth, events, applications, team, payments,
             operations, settings, users, ats, home, notifications, jobs, ...)
           • Unified classified logs (`GET /v1/admin/operations/logs`)
           • Responsive Google Sans HTML email templates (Gmail STARTTLS)
           • Swagger UI API explorer (`/docs`, `/openapi.json` — dev only)
           • Connects to Firestore, Firebase Auth & Storage via ADC in production
```

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion |
| **Backend** | Go 1.23, Chi v5, Firebase Admin Go SDK, Excelize, HS256 JWT + Firebase ID token dual auth |
| **Database & Auth** | Cloud Firestore, Firebase Authentication, Firebase Storage |
| **Integrations** | Cashfree Payment Gateway, Google Gemini API, Gmail SMTP (`MLSC SVEC`) |
| **Hosting & CDN** | Firebase App Hosting (Envoy + Google Cloud CDN), Cloud Run, Secret Manager |
| **SEO** | App Router `sitemap.ts`, `robots.ts`, `manifest.ts`, per-page canonicals, Open Graph (`1200x1200`), Schema.org `@graph` JSON-LD |

---

## Repository Structure

```text
mlsc.svec/
├── src/
│   ├── app/
│   │   ├── (public)/        # Home, About, Team, Events, Domains, Blog, Study, Schedule, Apply, Contact, ...
│   │   ├── docs/            # Integrated SSoT documentation portal (/docs, 11 sections, 68 articles)
│   │   ├── admin/           # Bento Admin Panel (Dashboard, Analytics, Events, Applications, Team, Operations, Logs)
│   │   ├── api/             # Lightweight proxies (image, quiz, roadmap)
│   │   ├── layout.tsx       # Root metadata, fonts, Schema.org @graph, Analytics
│   │   ├── sitemap.ts       # Dynamic XML sitemap (static + domains + blog + study + live events)
│   │   ├── robots.ts        # Dynamic robots.txt aligned with trailingSlash
│   │   └── manifest.ts      # Web App Manifest
│   ├── components/          # UI primitives, public header/footer, admin shell, bulk import, unified logs
│   ├── lib/
│   │   ├── go-client/       # Universal (SSR + browser) typed client for the Go API
│   │   ├── blog-posts.ts    # Editorial blog registry (powers /blog and sitemap.xml)
│   │   └── study-data.ts    # Study courses registry (powers /study and sitemap.xml)
│   └── proxy.ts             # Next.js auth middleware verifying HS256 `session` JWT
├── backend-go/
│   ├── cmd/api/             # HTTP entrypoint
│   ├── internal/app/        # Router, CORS, Swagger/OpenAPI docs, server runner
│   ├── internal/modules/    # Domain microservices (events, applications, team, payments, operations, ...)
│   ├── internal/platform/   # Config, middleware, Firestore utils, JWT/Firebase auth, SMTP & templates
│   ├── Dockerfile           # Distroless static Go container
│   └── apphosting.yaml      # Cloud Run scaling config for `backend-go`
├── docs/                    # Markdown documentation source (served at /docs)
├── public/                  # Static fonts, icons, preview images, ads.txt
├── apphosting.yaml          # Firebase App Hosting config for frontend `mlsc`
├── firebase.json            # Firebase project mapping (`backend-go`, Firestore & Storage rules)
└── next.config.mjs          # Security headers, CDN Cache-Control, AVIF/WebP image config
```

---

## Local Development

### Prerequisites
- Node.js 20+
- Go 1.23+
- Access to Firebase project `mlsc-30` (local `.env` + `service-account.json`, never committed)

### 1. Environment Variables
Create `.env` (loaded automatically by both Next.js and Go — never commit secrets):

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_FIREBASE_*` | Public Firebase client config |
| `NEXT_PUBLIC_GO_API_URL` | Go API URL for browser requests (e.g. `http://127.0.0.1:8080`) |
| `GO_API_URL` | Go API URL for SSR requests |
| `JWT_SECRET` | Shared HS256 signing key — **must match identically** between frontend & Go backend |
| `GOOGLE_APPLICATION_CREDENTIALS` | Local path to `service-account.json` (omit in Cloud Run / App Hosting) |
| `GMAIL_USER` / `GMAIL_APP_PASSWORD` | Gmail SMTP credentials for transactional emails |
| `GEMINI_API_KEY` / `GOOGLE_API_KEY` | Gemini API key |
| `CASHFREE_APP_ID` / `CASHFREE_SECRET_KEY` / `CASHFREE_MODE` | Cashfree payment gateway settings |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed browser origins |

### 2. Start the Go Backend
```powershell
cd backend-go
go run ./cmd/api
```
- Health check: `http://127.0.0.1:8080/v1/operations/health`
- Interactive API docs (dev only): `http://127.0.0.1:8080/docs`

### 3. Start the Next.js Frontend
```powershell
npm install
npm run dev
```
- Frontend: `http://localhost:3000`
- Admin login: `http://localhost:3000/login`

---

## Verification & Testing

```powershell
# Frontend type check
npm run typecheck

# Frontend production build
npm run build

# Go vet, unit tests & build
cd backend-go
go vet ./...
go test -v ./...
go build ./...
```

---

## Deployment (Firebase App Hosting + Cloud Run)

Both services run in Firebase project **`mlsc-30`**:
- **Frontend (`mlsc`):** configured by [`apphosting.yaml`](apphosting.yaml)
- **Go API (`backend-go`):** configured by [`firebase.json`](firebase.json) & [`backend-go/apphosting.yaml`](backend-go/apphosting.yaml)

> **Important:** Store secrets (`JWT_SECRET`, `GMAIL_*`, `GEMINI_API_KEY`, `CASHFREE_*`) in **Google Cloud Secret Manager** and ensure `mlsc` and `backend-go` both bind to the **exact same `JWT_SECRET` secret** (no plain-text overrides in the UI). Do **not** set `GOOGLE_APPLICATION_CREDENTIALS` in production — Cloud Run uses Application Default Credentials (ADC) automatically.

```powershell
# 1. Push latest commits
git push

# 2. Trigger rollouts from CLI (Windows PowerShell)
firebase.cmd apphosting:rollouts:create backend-go -b feat/go-backend-full-migration --project mlsc-30 --force
firebase.cmd apphosting:rollouts:create mlsc -b feat/go-backend-full-migration --project mlsc-30 --force

# 3. Inspect live logs
gcloud.cmd run services logs read backend-go --project=mlsc-30 --region=us-central1 --limit=30
gcloud.cmd run services logs read mlsc --project=mlsc-30 --region=us-central1 --limit=30
```

---

## SEO & CDN Highlights

- **Dynamic Sitemap (`/sitemap.xml`):** Generated by [`src/app/sitemap.ts`](src/app/sitemap.ts) (`revalidate = 3600`) — covers static hubs, `/docs/` (all 68 articles), 8 domain tracks, all blog articles, study courses, and live events fetched from the Go API.
- **Robots (`/robots.txt`):** Generated by [`src/app/robots.ts`](src/app/robots.ts) — allows Googlebot & AdSense (`Mediapartners-Google`), blocks internal/admin/auth/utility paths with trailing slashes aligned to `next.config.mjs`.
- **Canonical URLs & Open Graph:** Root `layout.tsx` uses a clean `title.template` (`%s | MLSC X SVEC`) with no inherited homepage canonical; each public page declares its own trailing-slash canonical URL and `1200x1200` preview image (`/mlsc-preview.png`).
- **Structured Data:** Valid Schema.org `@graph` (`Organization` + `WebSite`) in `src/app/layout.tsx`.
- **CDN Caching:** Immutable 1-year headers for `/_next/static/*` and `/fonts/*`, 30-day edge caching (`s-maxage=2592000`) for static images and `/api/image` proxy responses, AVIF/WebP image negotiation, and ISR (`revalidate = 300` / `3600`) on public catalog pages.

---

© 2027 MLSC SVEC. All rights reserved.
