# MLSC SVEC — Go Modular Microservice Architecture

This backend uses a **Modular Microservice** design: every domain lives in its own isolated module under `internal/modules/<name>` and implements a single `app.Module` contract. The **exact same code** can run as:

1. **One unified gateway (`cmd/api`)** — best for staying inside Cloud Run's free tier with ~25 MB RAM and zero inter-service latency.
2. **Independent microservices (`cmd/services/*`)** — deploy any module independently to its own Cloud Run service when traffic grows.

```mermaid
flowchart TB
    NextJS["Next.js 16 Frontend"] --> Gateway["cmd/api (Unified Gateway)"]
    NextJS -. "Or deploy separately" .-> SvcEvents["events-service :8081"]
    NextJS -. "Or deploy separately" .-> SvcUsers["users-service :8082"]
    NextJS -. "Or deploy separately" .-> SvcApps["applications-service :8083"]
    NextJS -. "Or deploy separately" .-> SvcContent["content-service :8084"]

    Gateway --> Health["health"]
    Gateway --> Events["events"]
    Gateway --> Profile["profile"]
    Gateway --> Users["users"]
    Gateway --> Apps["applications"]
    Gateway --> Team["team"]
    Gateway --> Home["home"]

    SvcEvents --> Events
    SvcUsers --> Users
    SvcUsers --> Profile
    SvcApps --> Apps
    SvcContent --> Team
    SvcContent --> Home

    Events --> Platform["internal/platform (Firebase, Auth, RBAC, CORS, Logging)"]
    Profile --> Platform
    Users --> Platform
    Apps --> Platform
    Team --> Platform
    Home --> Platform
    Platform --> Firestore["Firestore (mlsc-30) via Official Go Admin SDK + ADC"]
```

## Exact Firestore Parity (Zero Corruption / Zero Migration)
| Module | Firestore Collection(s) |
| :--- | :--- |
| `events` | `events`, `events/{id}/registrations` |
| `profile` | `users`, `events/{id}/registrations` (public excludes `email`, `phone`, `rollNo`) |
| `users` | `users` (Super Admin `vinaysiddha19@gmail.com` protected from disable/demotion) |
| `applications` | `applications` (`isArchived == false`) |
| `team` | `teamCategories` (ordered by `order`), `teamMembers` (public excludes `email`) |
| `home` | `home_hero`, `home_ambassadors`, `home_gallery`, `home_chapters` |

## How to Add a New Module (2 Minutes)
1. Copy `internal/modules/_template/` to `internal/modules/<feature>/`
2. Implement `Name()` and `RegisterRoutes(r app.Routers, auth *middleware.Authenticator)`
3. Add `<feature>.NewModule(fb.Firestore)` to `cmd/api/main.go` (and optionally `cmd/services/<feature>/main.go`)

## Deploy Any Service to Cloud Run Free Tier
```bash
# Unified gateway (recommended for free tier)
gcloud run deploy mlsc-api --source . --project mlsc-30 --region us-central1 --memory 256Mi --allow-unauthenticated

# Or deploy a single microservice independently
docker build --build-arg TARGET=./cmd/services/events -t gcr.io/mlsc-30/events-service .
gcloud run deploy events-service --image gcr.io/mlsc-30/events-service --project mlsc-30 --region us-central1 --memory 256Mi --allow-unauthenticated
```
