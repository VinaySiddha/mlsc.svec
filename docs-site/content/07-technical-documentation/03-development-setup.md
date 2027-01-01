---
title: 'Development Setup & Local Workflow'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '03-development-setup'
description: 'Step-by-step local setup for running both the Next.js 16 frontend, Go 1.23 backend, and docs-site together on Windows/macOS/Linux.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Development Setup & Local Workflow

Running MLSC SVEC locally starts **two** processes (plus `docs-site` optionally):
1. **Go API (`backend-go/`)** on `http://127.0.0.1:8080`
2. **Next.js 16 frontend (`src/`)** on `http://localhost:3000`
3. *(Optional)* **Documentation portal (`docs-site/`)** on `http://localhost:3001`

---

## 1. Prerequisites

| Tool | Required Version | Verification Command |
|---|---|---|
| **Node.js** | v20.x or v22.x LTS | `node -v` |
| **Go** | v1.23+ | `go version` |
| **Git** | Latest | `git --version` |
| **Firebase CLI** *(for deploys)* | Latest (`firebase-tools`) | `firebase.cmd --version` |
| **Google Cloud SDK** *(for logs/IAM)* | Latest | `gcloud.cmd --version` |

> [!TIP]
> On Windows PowerShell where `.ps1` scripts are restricted by execution policy, always invoke `firebase.cmd`, `gcloud.cmd`, and `npm.cmd`.

---

## 2. Environment Configuration

Both Next.js and Go automatically load `.env` from the repository root (`backend-go/internal/platform/config/config.go` scans `.env`, `../.env`, `.env.local`, and `../.env.local` without overriding OS environment variables).

### Local `.env` (never commit!)
```env
# Firebase Web Client Config
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=mlsc-30.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=mlsc-30
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=mlsc-30.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=376409105264
NEXT_PUBLIC_FIREBASE_APP_ID=...

# Local Go Service Account (do NOT set in Cloud Run / App Hosting)
GOOGLE_APPLICATION_CREDENTIALS=E:/mlsc.svec/service-account.json

# Shared HS256 Session Signing Secret (no extra quotes, no trailing comments)
JWT_SECRET=<generate-a-long-random-string>

# Transactional Email (Gmail App Password, 16 chars, no spaces)
GMAIL_USER=your-sender@gmail.com
GMAIL_APP_PASSWORD=xxxxxxxxxxxxxxxx

# AI & Payments
GEMINI_API_KEY=...
CASHFREE_APP_ID=...
CASHFREE_SECRET_KEY=...
CASHFREE_MODE=sandbox
```

### Local `.env.local` (frontend Go URL wiring)
```env
NEXT_PUBLIC_GO_API_URL=http://127.0.0.1:8080
GO_API_URL=http://127.0.0.1:8080
```

> [!WARNING]
> **Avoid double quotes (`""value""`) and inline `# comments` on secret lines.** If you accidentally have `$env:JWT_SECRET="YOUR_JWT_SECRET"` exported in your terminal, Go prefers OS env vars over `.env`, causing `401` errors on admin endpoints. Clear it with `Remove-Item Env:JWT_SECRET`.

---

## 3. Running All Services Locally

### Terminal 1 — Go Backend (`:8080`)
```powershell
cd backend-go
go run ./cmd/api
```
Confirm it's healthy:
- Health check: `http://127.0.0.1:8080/v1/operations/health`
- Interactive Swagger UI (dev only): `http://127.0.0.1:8080/docs`
- OpenAPI JSON: `http://127.0.0.1:8080/openapi.json`

### Terminal 2 — Next.js Frontend (`:3000`)
```powershell
npm install
npm run dev
```
- Public website: `http://localhost:3000`
- Admin login: `http://localhost:3000/login`
- Unified classified logs: `http://localhost:3000/admin/operations/logs`

### Terminal 3 — Documentation Site (`:3001`, optional)
```powershell
npm run docs:dev
```
Opens `http://localhost:3001`.

---

## 4. Pre-Commit Verification Commands

```powershell
# Frontend type check (root)
npm run typecheck

# Frontend production build
npm run build

# Go static analysis, unit tests & build
cd backend-go
go vet ./...
go test -v ./...
go build ./...

# Docs site type check
cd ../docs-site
npm run typecheck
```

---

## 5. First-Time Admin Login Troubleshooting (Local)

If you previously ran the pre-Go Next.js backend on `localhost:3000`, Chrome may hold an old **`HttpOnly` `session` cookie** that client JavaScript cannot overwrite:
1. Open DevTools → **Application** → **Cookies** → `http://localhost:3000`.
2. Delete the `session` cookie once.
3. Visit `http://localhost:3000/login` and sign in fresh.
4. `LoginForm` saves the Go-issued JWT to both `localStorage.mlsc_admin_token` (for browser API calls) and the `session` cookie (for Next.js SSR & `proxy.ts`).
