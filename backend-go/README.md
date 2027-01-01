# MLSC SVEC — Go Backend (`mlsc-backend-go`)

Clean, modular Go (`chi`) API backend using the **official Firebase Admin Go SDK (`firebase.google.com/go/v4`)** and your existing **Firestore (`mlsc-30`)** database. Designed to run on **Google Cloud Run Free Tier** using **Application Default Credentials (ADC)** (no `service-account.json` needed in production).

## Architecture

```text
backend-go/
├── cmd/api/main.go                       # Server wiring, routes, graceful SIGTERM shutdown
├── internal/
│   ├── config/config.go                  # Validated environment config
│   ├── firebase/client.go                # Official Firebase Admin SDK (ADC or local JSON)
│   ├── httpx/response.go                 # Standardized JSON & error helpers
│   ├── middleware/
│   │   ├── auth.go                       # Firebase ID Token OR Next.js HS256 session JWT + RequireRole
│   │   ├── cors.go                       # Strict origin allowlist CORS
│   │   └── logger.go                     # Structured JSON logging for Cloud Run
│   └── modules/
│       ├── health/handler.go             # GET /healthz, GET /readyz
│       ├── events/                       # model.go, repository.go, service.go, handler.go, service_test.go
│       └── profile/                      # model.go, repository.go, handler.go
├── Dockerfile                            # Multi-stage distroless image (~20 MB)
├── .dockerignore
└── .env.example
```

## Endpoints Implemented

### Health
- `GET /healthz` — Liveness probe
- `GET /readyz` — Readiness probe (verifies Firestore connection)

### Public
- `GET /v1/events` — List all events
- `GET /v1/events/{id}` — Event detail
- `GET /v1/profile/{username}` — Public profile + attended events (**never exposes `email`, `phone`, `rollNo`**)

### Authenticated User (`Bearer <Firebase ID Token>` or `session` cookie)
- `GET /v1/profile/me/activity` — Live attended/upcoming/missed events & attendance rate

### Admin (`super_admin`, `admin`, `event_admin`)
- `GET /v1/admin/events` — Events enriched concurrently with live `registrationCount` & `checkedInCount`
- `GET /v1/admin/events/{id}/registrations` — Full registrant list
- `PATCH /v1/admin/events/{id}/registrations/{regId}/check-in` — Toggle check-in status
- `GET /v1/admin/events/{id}/export?format=xlsx|csv` — Styled 2-sheet Excel workbook or CSV with **formula-injection neutralization**

## Local Setup

1. Install Go 1.23+ (on Windows: `winget install GoLang.Go`)
2. Generate `go.sum` and verify:
   ```powershell
   cd backend-go
   go mod tidy
   go test ./...
   go run ./cmd/api
   ```
3. Copy `.env.example` → `.env` and replace `../service-account.json` with a **freshly rotated** Firebase key.

## Deploy Free on Google Cloud Run (Uses ADC — No Key File!)

```bash
cd backend-go
gcloud run deploy mlsc-api \
  --source . \
  --project mlsc-30 \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 256Mi \
  --min-instances 0 \
  --max-instances 5 \
  --set-env-vars "FIREBASE_PROJECT_ID=mlsc-30,FIREBASE_STORAGE_BUCKET=mlsc-30.firebasestorage.app,CORS_ALLOWED_ORIGINS=https://mlscsvec.com,https://www.mlscsvec.com" \
  --set-secrets "JWT_SECRET=JWT_SECRET:latest"
```

## Migration Roadmap (Zero Downtime)
1. **Phase 1 (Done in scaffold):** Health, Events (stats, check-in, Excel/CSV export), Profile activity.
2. **Phase 2:** Port Event CRUD (`POST/PUT/DELETE /v1/admin/events`), Applications, and Team modules.
3. **Phase 3:** Port Payments (Cashfree webhooks), Announcements (Gmail SMTP), and Operations logs.
4. **Phase 4:** Point Next.js `NEXT_PUBLIC_API_URL` at Cloud Run and delete duplicate Server Actions.
