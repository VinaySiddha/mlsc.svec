---
title: 'Architecture & Technology Stack'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '02-architecture-and-tech-stack'
description: 'Deep technical overview of the decoupled Next.js 16 + Go 1.23 microservice architecture running on Firebase App Hosting and Cloud Run.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Architecture & Technology Stack

MLSC SVEC (`mlscsvec.com`) uses a **decoupled two-service cloud architecture** inside Firebase project **`mlsc-30`**, separating the public/admin Next.js 16 frontend from a modular **Go 1.23** backend microservice.

> [!NOTE]
> Earlier documentation described a monolithic Next.js + Genkit + Razorpay + Cloudflare Workers setup. Those components have been **retired and removed**. This page documents the verified production system.

---

## 1. End-to-End System Architecture

```mermaid
flowchart TB
    User["Student / Admin Browser"] --> Edge["Firebase App Hosting Edge (Envoy + Cloud CDN)"]
    Crawler["Search Crawlers (Googlebot / AdSense)"] --> Edge

    subgraph FE["Frontend Service: mlsc (Firebase App Hosting / Cloud Run)"]
        Edge --> Proxy["src/proxy.ts (HS256 JWT Gate)"]
        Edge --> NextSSR["Next.js 16 App Router (RSC / ISR / Static)"]
        NextSSR --> GoClient["src/lib/go-client/* (SSR + Browser SDK)"]
        NextSSR --> LocalProxies["/api/image, /api/quiz, /api/roadmap"]
        NextSSR --> SEO["sitemap.ts, robots.ts, manifest.ts"]
    end

    GoClient -->|"HTTPS + Bearer JWT / Cookie"| API

    subgraph BE["Backend Service: backend-go (Cloud Run, us-central1)"]
        API["Chi v5 Router + CORS + Structured Logger"]
        API --> AuthMW["middleware.Authenticator (Firebase ID Token OR HS256 JWT)"]
        AuthMW --> Modules["18 Domain Modules (auth, events, applications, team, payments, operations, ...)"]
        Modules --> Mailer["Gmail STARTTLS Mailer (27 Google Sans HTML Templates)"]
        Modules --> Excel["Excelize (.xlsx / .csv Exports)"]
    end

    Modules -->|"ADC (no JSON key in prod)"| Firestore[("Cloud Firestore (asia-south1)")]
    Modules --> FBAuth["Firebase Authentication"]
    Modules --> Storage["Firebase Storage"]
    Modules --> Cashfree["Cashfree PG API (2023-08-01)"]
    Modules --> Gemini["Google Gemini API"]
    Mailer --> SMTP["Gmail SMTP (smtp.gmail.com:587)"]

    SM["Google Cloud Secret Manager"] -.->|"JWT_SECRET (shared)"| Proxy
    SM -.->|"JWT_SECRET, GMAIL_*, GEMINI_*, CASHFREE_*"| Modules
```

---

## 2. Production Technology Stack

| Layer | Technology | Role & Details |
|---|---|---|
| **Frontend Framework** | Next.js 16 (App Router, Turbopack), React 19 | SSR, ISR (`revalidate = 300/3600`), Client Components, dynamic metadata routes |
| **Language & UI** | TypeScript 5, Tailwind CSS 3, Radix UI / shadcn/ui | Strict dark Bento admin UI + animated public marketing & portal pages |
| **Motion & Charts** | Framer Motion, Recharts, Lucide & Tabler Icons | Scroll reveals, interactive dashboards, analytics visualizations |
| **Backend Runtime** | Go 1.23 (`golang:1.23-alpine` → `distroless/static-debian12:nonroot`) | Single static binary (`CGO_ENABLED=0`), low memory, instant cold start (`minInstances: 0`) |
| **HTTP Router** | Chi v5 (`github.com/go-chi/chi/v5`) | Layered route groups: `r.V1` (public), `r.Auth` (authenticated), `r.Admin` (RBAC) |
| **Auth & Sessions** | Firebase Auth + HS256 JWT (`golang-jwt/jwt/v5` & `jose`) | 24-hour signed `session` JWT issued by Go after Firebase ID token verification |
| **Database** | Google Cloud Firestore (`asia-south1`, `(default)`) | 25 live collections accessed exclusively via Firebase Admin Go SDK (ADC in prod) |
| **File Storage** | Firebase Storage (`mlsc-30.firebasestorage.app`) | Event banners, team avatars, resumes (via signed/proxied flows) |
| **Payments** | Cashfree Payment Gateway (`2023-08-01`) + Manual UPI Ledger | Order creation, HMAC-SHA256 webhook verification, approval/refund workflow |
| **Transactional Email** | Gmail STARTTLS (`MLSC SVEC` display name) | 27 responsive, XSS-escaped `Google Sans` HTML templates (login alerts, onboarding, receipts, reminders) |
| **Exports & Docs** | Excelize v2 (`.xlsx`), `jspdf` / `papaparse`, OpenAPI 3 / Swagger UI | Formula-safe registrant exports; auto-discovered `/docs` in development |
| **Hosting & CDN** | Firebase App Hosting (`mlsc`, `backend-go`) + Envoy / Cloud CDN | Automatic GitHub rollouts, immutable static asset headers, AVIF/WebP image negotiation |
| **Secrets** | Google Cloud Secret Manager | Runtime secret injection; zero secrets stored in git or Docker images |
| **Observability** | Structured JSON `slog`, Unified Logs UI, GA4 | Cloud Run request logs + unified classified Firestore log viewer at `/admin/operations/logs` |

---

## 3. Why Next.js + Go (Instead of Next.js Server Actions)?

1. **Zero Admin SDK Crashes in Frontend Bundles:** Removing `firebase-admin`, `genkit`, `nodemailer`, and legacy `src/app/actions/` eliminated cold-start bloat and `500 Internal Server Error` failures on App Hosting SSR routes.
2. **Predictable Free-Tier Scaling:** Go compiles to a tiny static distroless container with sub-second startup, allowing `minInstances: 0` on Cloud Run without Node.js memory overhead.
3. **Single API Contract:** Both Next.js SSR, browser client components, and future mobile apps consume the exact same REST API (`/v1/*`) documented automatically at `/docs` during development.
4. **Centralized Security Boundary:** RBAC checks, HMAC webhook verification, input size limits, HTML escaping, and SMTP sending live in one auditable Go codebase.

---

## 4. Request Lifecycle & Dual Auth Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant FB as Firebase Auth
    participant GO as backend-go (Cloud Run)
    participant NX as mlsc (Next.js proxy.ts)
    participant DB as Cloud Firestore

    B->>FB: Sign in (Google Popup or Email/Password)
    FB-->>B: Firebase ID Token (1h TTL)
    B->>GO: POST /v1/auth/admin-google { idToken }
    GO->>FB: VerifyIDToken(idToken)
    GO->>DB: Load users/{uid} (role, disabled, domain)
    GO-->>B: 200 { success, token (HS256 JWT, 24h), role, email }
    B->>B: Save token in localStorage (mlsc_admin_token) + session cookie
    B->>NX: GET /admin/events/ (Cookie: session=JWT)
    NX->>NX: jwtVerify(JWT, JWT_SECRET) (<1ms, zero DB calls)
    NX->>GO: SSR GET /v1/admin/events (Authorization: Bearer JWT + Cookie)
    GO->>GO: Verify HS256 JWT + RequireRole(event_admin+)
    GO->>DB: Query events & registrations
    GO-->>NX: 200 { events: [...] }
    NX-->>B: Rendered Admin Bento HTML
```

> [!IMPORTANT]
> Both `mlsc` and `backend-go` **must** bind `JWT_SECRET` to the exact same Secret Manager entry. If `mlsc` has a stale plain-text override in the App Hosting UI, login succeeds at Go (`POST 200`) and immediately bounces back to `/login/` with `[proxy] session JWT rejected: ERR_JWS_SIGNATURE_VERIFICATION_FAILED`.

---

## 5. Caching & CDN Strategy

| Asset / Route Pattern | Strategy | `Cache-Control` Header |
|---|---|---|
| `/_next/static/*` | Content-hashed immutable | `public, max-age=31536000, immutable` |
| `/fonts/*` (`Google Sans` `.woff2`) | Immutable self-hosted fonts | `public, max-age=31536000, immutable` |
| `/images/*` & `*.{png,jpg,jpeg,webp,avif,svg,ico,woff2,ttf}` | Browser 7d / CDN 30d + SWR | `public, max-age=604800, s-maxage=2592000, stale-while-revalidate=2592000` |
| `/api/image?url=...` | SSRF-allowlisted streaming proxy | `public, max-age=604800, s-maxage=2592000, immutable` |
| `/ads.txt` | Daily cache | `public, max-age=86400, s-maxage=86400` |
| `/`, `/sitemap.xml` | ISR (1 hour) | `s-maxage=3600, stale-while-revalidate` |
| `/events/`, `/events/[id]/`, `/schedule/` | ISR (5 minutes) | `s-maxage=300, stale-while-revalidate` |
| `/team/`, `/apply/` | Dynamic (live chapter/hiring flags) | Uncached |
| `/admin/*`, `/v1/admin/*` | Authenticated private | `no-store` |
