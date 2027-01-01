# Full Next.js SSR → Go Microservices Migration Plan

> **For agentic workers:** Follow `verification-before-completion` after every module batch (`go vet`, `go test`, `go build`, and `audit-ssr-gap.mjs`).

**Goal:** Achieve 100% Firestore collection & SSR data-layer parity between Next.js (`src/app/**`) and the modular Go microservice backend (`backend-go/`) without modifying or risking the live Next.js app.

**Architecture:** Every module implements `app.Module` inside `backend-go/internal/modules/<name>/`, shares `internal/platform/*`, mounts in the unified free-tier gateway (`cmd/api`), and can also be deployed independently under `cmd/services/<name>/`.

**Tech Stack:** Go 1.27 (`chi/v5`), official Firebase Admin Go SDK (`firebase.google.com/go/v4`), `excelize/v2`, `golang-jwt/jwt/v5`, Cloud Run (ADC).

## Global Constraints
- Keep live Next.js app (`src/`) 100% untouched during backend parity build.
- Exact Firestore collection & field parity — zero destructive migrations.
- Public endpoints must never leak private fields (`email`, `phone`, `rollNo`).
- All admin endpoints enforce `middleware.RequireRole(...)` using `internal/platform/roles`.
- Verify every claim with fresh `audit-ssr-gap.mjs`, `go vet ./...`, `go test -v ./...`, and `go build ./...`.

## Tasks
- [x] **Task 1:** Read `E:\.agent` skills & run Pass 1 audit across all 33 real Firestore collections & 45 SSR pages.
- [ ] **Task 2:** Add `settings` (`settings`, `panels`), `notifications` (`notifications`), `payments` (`donations`, `mlsc_payments`, `customPayments`, `pendingEventRegistrations`, `atsPayments`), and `operations` (`systemLogs`, `bugReports`, `communityReports`, `contributions`, `pullRequests`, `contactMessages`, `serviceRequests`).
- [ ] **Task 3:** Add `quizzes` (`daily_quizzes`, `quiz_leaderboard`), `jobs` (`jobs`, `jobs_meta`), `community` (`communityPosts`), `ats` (`atsAttempts`, `atsRequests`), plus `applications` analytics endpoint (`GET /v1/admin/applications/analytics`) and `registeredEvents` legacy fallback in `profile`.
- [ ] **Task 4:** Register all modules in `cmd/api/main.go`, add `cmd/services/operations` & `cmd/services/payments` microservices, run Pass 2 (re-run collection audit → target 0 missing real collections), and Pass 3 (`go vet`, `go test -v ./...`, `go build ./...` + add tests for `fsutil`, `roles`, `httpx`, and `middleware` RBAC).
