---
title: 'Deployment & CI/CD Pipelines'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '07-deployment-and-ci-cd'
description: 'Production deployment architecture on Firebase App Hosting + Cloud Run (`mlsc` & `backend-go`), Secret Manager bindings, and CLI rollout runbooks.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Deployment & CI/CD Pipelines

Both production services run inside Firebase project **`mlsc-30`** (`us-central1` compute, `asia-south1` Firestore):

- **Frontend (`mlsc`):** Next.js 16 App Hosting backend configured by root `apphosting.yaml`.
- **Backend (`backend-go`):** Go 1.23 container App Hosting / Cloud Run backend mapped in `firebase.json` (`rootDir: "backend-go"`) and configured by `backend-go/apphosting.yaml`.

---

## 1. Rollout Pipeline Architecture

```mermaid
flowchart LR
    Dev["Developer Commit & Push"] --> GH["GitHub Repository (feat/* → main)"]
    GH --> FAH1["App Hosting: mlsc (Next.js 16 Build)"]
    GH --> FAH2["App Hosting: backend-go (Dockerfile Build)"]
    SM["Cloud Secret Manager"] -.->|"JWT_SECRET (shared)"| FAH1
    SM -.->|"JWT_SECRET, GMAIL_*, GEMINI_*, CASHFREE_*"| FAH2
    FAH1 --> CDN["Envoy + Google Cloud CDN (mlscsvec.com)"]
    FAH2 --> CR["Cloud Run (backend-go-376409105264.us-central1.run.app)"]
```

---

## 2. Container Build (`backend-go/Dockerfile`)

- Multi-stage static Go build:
  - Builder: `golang:1.23-alpine`, copies **`go.mod` and `go.sum`** deterministically, runs `CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o /mlsc-service ./cmd/api`.
  - Runtime: `gcr.io/distroless/static-debian12:nonroot`, `ENV PORT=8080`, `ENV APP_ENV=production`, non-root user.
- `backend-go/.dockerignore` strictly excludes `.env`, `.env.*`, `service-account*.json`, `*.pem`, `*.key`, `.git`, and `*_test.go`.

---

## 3. Secret Manager & Environment Configuration

> [!CAUTION]
> **Critical Production Rule:** Both `mlsc` and `backend-go` must bind **`JWT_SECRET`** to **Secret Manager (`JWT_SECRET:latest`)**. Never set a plain-text `JWT_SECRET` override in the Firebase Console UI for `mlsc` — a mismatch causes login to succeed at Go (`POST 200`) and bounce back to `/login/` with `ERR_JWS_SIGNATURE_VERIFICATION_FAILED`.

| Variable / Secret | Service(s) | Storage | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_FIREBASE_*` | `mlsc` | `apphosting.yaml` (public) | Web client Firebase config |
| `NEXT_PUBLIC_GO_API_URL` | `mlsc` | `apphosting.yaml` (BUILD+RUNTIME) | `https://backend-go-376409105264.us-central1.run.app` (no trailing slash) |
| `GO_API_URL` | `mlsc` | `apphosting.yaml` (RUNTIME) | Same URL for SSR server fetches |
| `APP_ENV` | `backend-go` | Env var (`production`) | Disables Swagger `/docs` and enables secure cookies |
| `FIREBASE_PROJECT_ID` | `backend-go` | Env var (`mlsc-30`) | Connects via ADC (leave `GOOGLE_APPLICATION_CREDENTIALS` **unset**) |
| `CORS_ALLOWED_ORIGINS` | `backend-go` | Env var | Must include `https://mlscsvec.com,https://www.mlscsvec.com` (+ `*.hosted.app` if testing preview URLs) |
| `CASHFREE_MODE` | `backend-go` | Env var (`production`) | Must match the mode of `CASHFREE_APP_ID` / `CASHFREE_SECRET_KEY` |
| `JWT_SECRET` | **Both** | **Secret Manager** | Identical HS256 secret across `mlsc` & `backend-go` |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | `backend-go` | Secret Manager | Gmail SMTP credentials (`MLSC SVEC` sender) |
| `GEMINI_API_KEY`, `GOOGLE_API_KEY` | `backend-go` | Secret Manager | AI insights / ATS analysis |
| `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY` | `backend-go` | Secret Manager | Cashfree PG API credentials (no extra quotes!) |

---

## 4. CLI Rollout Commands (Windows PowerShell)

```powershell
# 1. Select project
firebase.cmd use mlsc-30

# 2. Create/update secrets (when rotating)
firebase.cmd apphosting:secrets:set JWT_SECRET --project mlsc-30
firebase.cmd apphosting:secrets:grantaccess JWT_SECRET --backend mlsc --project mlsc-30

# 3. Push commits & trigger rollouts
git push
firebase.cmd apphosting:rollouts:create backend-go -b feat/go-backend-full-migration --project mlsc-30 --force
firebase.cmd apphosting:rollouts:create mlsc -b feat/go-backend-full-migration --project mlsc-30 --force

# (Alternative) Deploy backend-go directly from local source without overwriting env/secrets:
gcloud.cmd run deploy backend-go --source ./backend-go --project mlsc-30 --region us-central1

# 4. Update CORS_ALLOWED_ORIGINS safely (use ^@^ delimiter for comma-separated values!)
gcloud.cmd run services update backend-go --project=mlsc-30 --region=us-central1 `
  --update-env-vars "^@^CORS_ALLOWED_ORIGINS=https://mlscsvec.com,https://www.mlscsvec.com,https://mlsc--mlsc-30.us-central1.hosted.app"
```

---

## 5. Post-Deploy Smoke Check

```powershell
# 1. Go health check
Invoke-RestMethod "https://backend-go-376409105264.us-central1.run.app/v1/operations/health"
# Expect: dbStatus=operational, aiStatus=operational, mailStatus=operational

# 2. Confirm admin routes reject unauthenticated callers (expect 401)
curl.exe -s -o NUL -w "%{http_code}\n" "https://backend-go-376409105264.us-central1.run.app/v1/admin/operations/logs"

# 3. Confirm frontend routes & SEO endpoints respond 200
curl.exe -s -o NUL -w "home=%{http_code}\n" "https://mlscsvec.com/"
curl.exe -s -o NUL -w "sitemap=%{http_code}\n" "https://mlscsvec.com/sitemap.xml"
curl.exe -s -o NUL -w "robots=%{http_code}\n" "https://mlscsvec.com/robots.txt"
```
