---
title: 'Git & GitHub Workflow'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '04-git-and-github-workflow'
description: 'Branching strategy, conventional commits, scoped staging rules, and PR verification checklist for the monorepo.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Git & GitHub Workflow

`mlsc.svec` is a **multi-service monorepo** containing the Next.js 16 frontend (`src/`), the Go 1.23 microservice (`backend-go/`), and the documentation portal (`docs-site/`).

---

## 1. Branching Model

```mermaid
flowchart LR
    Feat["feature/* | fix/* | docs/*"] -->|"PR + Review"| Dev["Dev (Integration)"]
    Dev -->|"Verified Release"| Main["main (Production)"]
    Main -->|"GitHub Webhook"| FAH["Firebase App Hosting Rollouts"]
    FAH --> FE["mlsc (Frontend)"]
    FAH --> BE["backend-go (Go API)"]
```

- **`main`:** Production branch connected to Firebase App Hosting (`mlsc` & `backend-go`).
- **`Dev`:** Active integration branch for feature testing prior to production promotion.
- **Topic branches (`feat/*`, `fix/*`, `docs/*`, `refactor/*`):** Short-lived branches dedicated to a single logical change.

---

## 2. Conventional Commit Format

```text
<type>(<scope>): <imperative summary>
```

Examples from this repository:
- `fix(auth): normalize JWT_SECRET in proxy and require token in login response`
- `fix(auth,payments): wire SSR Bearer auth, Go reject logs, and sanitize Cashfree customer_id`
- `feat(ops): add unified classified logs viewer across 7 Firestore collections`
- `docs(tech): align technical documentation with Go microservice and App Hosting`

---

## 3. Files That Must Never Be Committed

Ensure `.gitignore` and `.dockerignore` exclude:
- `.env`, `.env.*` (except `.env.example`)
- `service-account*.json`, `*.pem`, `*.key`
- `.next/`, `node_modules/`, `backend-go/bin/`
- Ad-hoc local scratch scripts or test dumps

> [!CAUTION]
> If a secret or service account key is ever pasted in chat, committed, or pushed, **immediately rotate/revoke it** in Google Cloud IAM, Cashfree Dashboard, or Google Account App Passwords — deleting the line in a later commit does **not** remove it from git history.

---

## 4. Pull Request Checklist

- [ ] Changes scoped strictly to the task (no accidental edits to `.env`, `.firebaserc`, or unrelated files).
- [ ] Frontend changes pass `npm run typecheck` (zero errors in `src/`).
- [ ] Go changes pass `go vet ./...`, `go test -v ./...`, and `go build ./...`.
- [ ] Public routes include proper `alternates.canonical` with trailing slash and clean `<title>` (no duplicate `| MLSC X SVEC`).
- [ ] API/schema/infra changes are reflected in `docs-site/content/07-technical-documentation/`.
- [ ] No new unauthenticated endpoints expose PII or admin actions.
