---
title: 'Technical Guidelines & Single Source of Truth Policy'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '01-technical-guidelines-and-policy'
description: 'Engineering standards, security boundaries, architectural guardrails, and the Single Source of Truth mandate for mlscsvec.com.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Technical Guidelines & Single Source of Truth Policy

> [!IMPORTANT]
> **Single Source of Truth (SSoT) Mandate:** All official MLSC SVEC technical specifications, API contracts, database schemas, environment matrices, and deployment runbooks must live on `docs.mlscsvec.com` (`docs-site/`). Information trapped only in chats, personal laptops, or verbal handovers is **not** institutional knowledge.

---

## 1. Where Knowledge Must Live

| Knowledge Type | Canonical Location | Owner |
|---|---|---|
| Architecture, APIs, Firestore schemas, runbooks | `docs-site/content/07-technical-documentation/` | Technical Lead |
| RBAC & Governance policies | `docs-site/content/04-teams-and-roles/` & `06-administration/` | President & Super Admin |
| Interactive Go API contract (dev only) | `http://127.0.0.1:8080/docs` (`/openapi.json`) | Backend Maintainer |
| Production env & scaling configuration | `apphosting.yaml` & `backend-go/apphosting.yaml` | DevOps / Tech Lead |
| Repository quick-start | Root `README.md` | Full-Stack Maintainer |

---

## 2. Core Engineering Principles

1. **Strict Separation of Frontend & Backend:**
   - The **Next.js 16 frontend** (`src/`) handles rendering, routing, SEO/CDN caching, and UX. It must **never** import `firebase-admin`, SMTP credentials, Cashfree secrets, or private keys.
   - The **Go 1.23 microservice** (`backend-go/`) owns all privileged Firestore reads/writes, RBAC enforcement, JWT signing, Cashfree HMAC verification, Excel exports, and SMTP email delivery.
2. **Type Safety & Runtime Validation:**
   - Frontend calls go through typed helpers in `src/lib/go-client/` with `zod` validation before submission.
   - Go handlers validate document IDs (`httpx.IsValidDocID`), cap JSON request bodies (`httpx.DecodeJSON`), enforce explicit collection allowlists, and never trust client-supplied `role`, `status`, or `isArchived` fields.
3. **Zero Secrets in Source Control or Logs:**
   - Never commit `.env`, `.env.local`, or `service-account*.json`.
   - Production secrets live exclusively in **Google Cloud Secret Manager** and are injected into Cloud Run / Firebase App Hosting at runtime.
   - Never log raw JWTs, Firebase ID tokens, SMTP passwords, or Cashfree keys. Auth rejections log only structured reason strings (`slog.Warn("auth_rejected", "path", ..., "reason", ...)`).
4. **Dual-Layer Auth Consistency:**
   - Both `mlsc` (Next.js `src/proxy.ts`) and `backend-go` (`internal/platform/middleware/auth.go`) verify HS256 `session` JWTs with the **exact same `JWT_SECRET` secret** from Secret Manager.
   - Plain-text UI overrides for `JWT_SECRET` are strictly forbidden — they cause `ERR_JWS_SIGNATURE_VERIFICATION_FAILED` redirects.
5. **Defensive Data Integrity:**
   - Prefer sorting and legacy-field filtering in Go when Firestore documents may omit optional fields (e.g., `date`, `order`, `isArchived`), preventing Firestore from silently hiding legacy documents.
   - Sanitize spreadsheet cell values against CSV/Excel formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
   - Escape all HTML email inputs and validate CTA links (`isSafeURL`) in `backend-go/internal/platform/mailer/templates.go`.
6. **Mandatory Pre-Merge Verification:**
   - Frontend: `node node_modules/typescript/bin/tsc --noEmit` (zero errors in `src/`) and `npm run build`.
   - Backend: `go vet ./...`, `go test -v ./...`, and `go build ./...`.
   - Documentation: Update affected pages in `docs-site/content/07-technical-documentation/` whenever an endpoint, collection, role, or env variable changes.

---

## 3. Prohibited Anti-Patterns

- ❌ Importing `firebase-admin` or Node SMTP libraries inside Next.js `src/`.
- ❌ Hardcoding passwords, API keys, or fallback admin credentials in code.
- ❌ Writing unauthenticated mutation routes or trusting client-supplied role claims.
- ❌ Leaving plain-text `JWT_SECRET` overrides in Firebase App Hosting Console UI.
- ❌ Setting `GOOGLE_APPLICATION_CREDENTIALS` inside Cloud Run / Firebase App Hosting (always use ADC).
- ❌ Putting a hardcoded root `alternates.canonical` in `src/app/layout.tsx` (child pages inherit it and break SEO indexing).
