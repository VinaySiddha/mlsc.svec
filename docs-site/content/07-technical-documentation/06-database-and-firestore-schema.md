---
title: 'Database & Firestore Schema'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '06-database-and-firestore-schema'
description: 'Verified inventory of all 25 live Cloud Firestore collections (asia-south1), field semantics, chapter isolation, and legacy-document query rules.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Database & Firestore Schema

Cloud Firestore (`(default)`, region **`asia-south1`**) in Firebase project **`mlsc-30`** is the single primary database for MLSC SVEC. All privileged reads and writes execute through the **Go 1.23 microservice (`backend-go/`)** using Application Default Credentials (ADC) in production.

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    USERS ||--o{ REGISTRATIONS : "attends (email / uid)"
    EVENTS ||--o{ REGISTRATIONS : "contains"
    EVENTS ||--o{ PENDING_EVENT_REGISTRATIONS : "awaits payment"
    TEAM_CATEGORIES ||--o{ TEAM_MEMBERS : "groups"
    APPLICATIONS }o--|| SETTINGS : "scoped by chapter"
    TEAM_MEMBERS }o--|| SETTINGS : "scoped by chapter"
    USERS ||--o{ DONATIONS : "contributes"
    USERS ||--o{ MLSC_PAYMENTS : "initiates / UPI"
    USERS ||--o{ ATS_ATTEMPTS : "runs"
    USERS ||--o{ BUG_REPORTS : "submits"
```

---

## 2. Complete Live Collection Inventory (25 Collections)

Verified directly from `backend-go/internal/modules/**/*.go`:

### Identity, Governance & Settings
| Collection | Purpose & Key Fields |
|---|---|
| `users` | Auth profiles (`uid`, `displayName`, `username`, `email`, `photoURL`, `role`, `domain`, `disabled`, `createdAt`). Verified `vinaysiddha19@gmail.com` is auto-provisioned as `super_admin`. |
| `settings` | Global docs including `activeChapter` (`"4.0"`), `chapters.{ver}.isHiringOpen`, `chapters.{ver}.isTeamVisible`, `deadline`, and `payment_gateways`. |
| `panels` | Interview panel assignments per domain. |
| `notifications` | Live announcement ticker messages displayed on public `SiteHeader`. |

### Events & Registrations
| Collection | Purpose & Key Fields |
|---|---|
| `events` | Event catalog (`title`, `description`, `category`, `date`, `time`, `venue`, `bannerImage`, `listImage`, `highlightImages[]`, `speakers[]`, `timeline[]`, `seatLimits`, `registrationOpen`, `registrationDeadline`, `registrationLimit`, `registrationFee`). |
| `registrations` | Event registrant records (`eventId`, `name`, `email`, `phone`, `rollNo`, `branch`, `year`, `checkedIn`, `checkedInAt`, `registeredAt`). |
| `registeredEvents` | Legacy/mirror event registration index. |
| `pendingEventRegistrations` | Paid event checkouts awaiting Cashfree confirmation before moving to `registrations`. |

### Recruitment & Chapter-Scoped Teams
| Collection | Purpose & Key Fields |
|---|---|
| `applications` | Recruitment applications (`name`, `email`, `phone`, `rollNo`, `branch`, `yearOfStudy`, `technicalDomain`, `nonTechnicalDomain`, `status`, `chapter`, `isArchived`, `interviewAttended`, `isRecommended`, `aiRatings`, `manualRatings`, `ratings`, `submittedAt`). |
| `teamCategories` | Organizational sections (`name`, `subDomain`, `order`). |
| `teamMembers` | Chapter-scoped team members (`name`, `email`, `role`, `categoryId`, `categoryName`, `subDomain`, `chapter`, `order`, `linkedin`, `image`, `onboardingToken`, `onboardingCompleted`). **`onboardingToken` is stripped on public reads.** |

### Payments & Commerce
| Collection | Purpose & Key Fields |
|---|---|
| `donations` | Cashfree donation orders (`orderId`, `cfOrderId`, `amount`, `currency`, `customerName`, `customerEmail`, `customerPhone`, `status`, `purpose`, `createdAt`). |
| `mlsc_payments` | Unified Cashfree & Manual UPI payment ledger (`orderId`, `amount`, `type`, `eventId`, `status`, `utr`, `registrationData`). Listing requires auth (`r.Auth`) and restricts non-admins to their own email. |
| `customPayments` | Custom admin-tracked payment records. |
| `atsPayments` | Resume ATS analysis payment verification records. |

### ATS, Career, Community & Study
| Collection | Purpose & Key Fields |
|---|---|
| `atsAttempts` | Per-user ATS usage quota / attempt tracking. |
| `atsRequests` | ATS analysis request history and outputs. |
| `jobs` & `jobs_meta` | Curated job listings and sync metadata. |
| `daily_quizzes` | Daily quiz questions and metadata. |
| `communityPosts` | Community forum posts. |

### Operations Center & Unified Logs (`GET /v1/admin/operations/logs`)
| Collection | Unified Log Category | Key Fields |
|---|---|---|
| `systemLogs` | Auto-classified (`auth`, `payments`, `team`, `events`, `applications`, `email`, `error`, `activity`) | `type`, `message`, `details`, `userId`, `userName`, `userEmail`, `timestamp`, `meta` |
| `bugReports` | `bugs` | `title`, `description`, `severity`, `category`, `status`, `upvotedBy[]`, `comments[]`, `userEmail`, `createdAt` |
| `communityReports` | `moderation` | `contentType`, `contentId`, `postId`, `reason`, `reporterName`, `resolved`, `createdAt` |
| `contactMessages` | `contacts` | `name`, `email`, `subject`, `message`, `status`, `createdAt` |
| `contributions` | `contributors` | `name`, `email`, `github`, `department`, `skills`, `status`, `feedback`, `createdAt` |
| `pullRequests` | `pull_requests` | `name`, `email`, `prLink`, `branchName`, `title`, `status`, `createdAt`, `mergedAt` |
| `serviceRequests` | `services` | `serviceType`, `userName`, `userEmail`, `department`, `parameters`, `status`, `createdAt` |

---

## 3. Critical Firestore Query Rules (Lessons Learned)

1. **Do NOT use `.OrderBy("date")` or `.OrderBy("order")` on legacy collections:** Firestore **silently excludes** any document missing the ordered field. Fetch documents and sort in Go (as implemented in `events`, `team`, and `operations/logs_unified.go`).
2. **Do NOT use `.Where("isArchived", "==", false)` on `applications`:** Legacy documents omit `isArchived`. Filter `isArchived == true` out in Go instead so all historical applications remain visible.
3. **Use `firestore.MergeAll` for partial settings updates:** `settings` chapter updates use `.Set(..., firestore.MergeAll)` so fresh chapter documents (`4.0`, `5.0`) never throw `NotFound`.
4. **Always strip secrets on public endpoints:** Never return `onboardingToken`, internal emails, or payment PII on unauthenticated `r.V1` routes.
5. **Security Rules gap to verify:** Confirm `firestore.rules` and `storage.rules` are committed to the repository and audited with deny-by-default rules so direct client SDK writes cannot bypass Go RBAC (see **Technical Review 2027**).

---

## 4. Reference Counts (Verified Snapshot — `mlsc-30`)

| Area | Approximate Count |
|---|---|
| Events | `5` dynamic events (`623` total registrations) + `4` archived static events |
| Applications | `733` (`312` Ch. `3.0` + `421` Ch. `4.0`) |
| Team | `4` categories, `47` members |
| Users | `299` registered accounts |
| Donations | `27` records |
| Operations | `150` `systemLogs`, `10` `bugReports`, `4` `contributions`, `3` `contactMessages` |
