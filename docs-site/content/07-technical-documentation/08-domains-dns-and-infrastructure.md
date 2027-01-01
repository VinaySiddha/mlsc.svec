---
title: 'Domains, DNS & Cloud Infrastructure'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '08-domains-dns-and-infrastructure'
description: 'Live Firebase project topology, service URLs, regions, CDN headers, SEO metadata routes, and CORS configuration.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Domains, DNS & Cloud Infrastructure

---

## 1. Live Service & Domain Map

| Service / Hostname | Backing Platform | Region / Target | Notes |
|---|---|---|---|
| `https://mlscsvec.com` | Firebase App Hosting (`mlsc`) | `us-central1` (Envoy + Cloud CDN) | Primary Next.js 16 portal (`trailingSlash: true`) |
| `https://www.mlscsvec.com` | Firebase App Hosting (`mlsc`) | `us-central1` | Allowed CORS origin |
| `https://mlsc--mlsc-30.us-central1.hosted.app` | Firebase App Hosting (`mlsc`) | `us-central1` | Default App Hosting URL (add to `CORS_ALLOWED_ORIGINS` if testing there) |
| `https://backend-go-376409105264.us-central1.run.app` | Cloud Run / App Hosting (`backend-go`) | `us-central1` | Go 1.23 REST API (`minInstances: 0`) |
| `https://docs.mlscsvec.com` | `docs-site/` Next.js app | Subdomain deployment | Official SSoT Documentation Hub |
| `(default)` Firestore | Google Cloud Firestore | `asia-south1` | 25 live collections |
| `mlsc-30.firebasestorage.app` | Firebase Storage | Multi-region / default | Banners, avatars, uploads |

---

## 2. Security & CDN Response Headers (`next.config.mjs`)

Every response from `mlsc` enforces:
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `poweredByHeader: false`, `compress: true`

CDN `Cache-Control` rules:
- `/_next/static/(.*)` & `/fonts/(.*)` → `public, max-age=31536000, immutable`
- `/images/(.*)` & `/:path*.:ext(png|jpg|jpeg|webp|avif|svg|ico|woff2|ttf)` → `public, max-age=604800, s-maxage=2592000, stale-while-revalidate=2592000`
- `/api/image` proxy → `public, max-age=604800, s-maxage=2592000, immutable` + `Vary: Accept`
- `/ads.txt` → `public, max-age=86400, s-maxage=86400`

---

## 3. SEO & Crawler Infrastructure

- **`/sitemap.xml` (`src/app/sitemap.ts`):** Dynamic ISR sitemap (`revalidate = 3600`) automatically combining static pages, 8 domain tracks, all editorial blog posts, study courses, and live events from `GET /v1/events`.
- **`/robots.txt` (`src/app/robots.ts`):** Allows Googlebot & `Mediapartners-Google` (AdSense), blocks `/admin/`, `/api/`, `/auth/`, `/login/`, `/profile/`, `/onboard/`, `/track/`, `/mlsc-pay/`, `/issue-tracker/`, `/status/`, `/quiz/`, `/donate/`, `/services/`, `/id/`.
- **`/manifest.webmanifest` (`src/app/manifest.ts`):** PWA manifest (`theme_color: #4285F4`, icons `256x256` & `1200x1200`).
- **Structured Data (`src/app/layout.tsx`):** Valid Schema.org `@graph` (`Organization` + `CollegeOrUniversity` `parentOrganization` + `WebSite`).
- **Canonical Rule:** Root `layout.tsx` does **not** set a global canonical. Every public page declares its own trailing-slash `alternates.canonical` and clean `<title>` (template: `%s | MLSC X SVEC`).

---

## 4. Firebase Project Metadata (`mlsc-30`)

- **Project ID:** `mlsc-30`
- **Project Number:** `376409105264`
- **Default Compute Service Account:** `376409105264-compute@developer.gserviceaccount.com`
- **Required IAM Roles for Cloud Run (`backend-go`):**
  - `roles/datastore.user` (Firestore read/write)
  - `roles/secretmanager.secretAccessor` (Secret Manager access)
  - Firebase Auth verification (enabled automatically via ADC in `mlsc-30`)
