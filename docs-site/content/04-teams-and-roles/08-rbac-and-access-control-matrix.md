---
title: 'RBAC & Access Control Matrix'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '08-rbac-and-access-control-matrix'
description: 'Dual-layer Role-Based Access Control (RBAC) across Next.js proxy.ts and Go backend middleware, role weights (10–100), and HS256 JWT lifecycle.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Role-Based Access Control (RBAC) & Permissions

MLSC SVEC enforces **dual-layer Role-Based Access Control (RBAC)** across both:
1. **Next.js edge gate (`src/proxy.ts`)** — protects `/admin/:path*` routes in `<1ms` before SSR runs.
2. **Go API middleware (`backend-go/internal/platform/middleware/auth.go`)** — enforces `RequireAuth` and `RequireRole(...)` on every `/v1/admin/*` and `r.Auth` endpoint.

---

## 1. Role Hierarchy (`src/lib/roles.ts` & Go `roles`)

```mermaid
flowchart TD
    SA["SUPER_ADMIN (100)<br/>Root Access, Users, Global Settings, Logs"] --> A["ADMIN (90)<br/>Operations, Analytics, Team, Payments, Events"]
    A --> EA["EVENT_ADMIN (80)<br/>Events, Registrations Hub, Check-In, Exports"]
    EA --> CM["COMMUNITY_MODERATOR (60)<br/>Announcements & Community Moderation"]
    CM --> CP["COMMON_PANEL (35)<br/>All-Domain Interview Evaluations"]
    CP --> P["PANEL (30)<br/>Domain-Scoped Interview Evaluations"]
    P --> VO["VIEW_ONLY (20)<br/>Read-Only Applications Observer"]
    VO --> U["USER (10)<br/>Public Portal, Registrations, Profile, Study"]
```

| Role (`Role`) | Label | Weight | Scope |
|---|---|---|---|
| `super_admin` | Super Admin | `100` | Full root access, user role provisioning, global chapter settings, logs, payments, hiring controls. |
| `admin` | Admin | `90` | Events, applications, analytics, team bulk import, payments, announcements, unified logs. |
| `event_admin` | Event Admin | `80` | Event lifecycle, registrant lists, Excel exports, check-in scanner, reminders & feedback. |
| `community_moderator` | Community Moderator | `60` | Community moderation and announcement ticker management. |
| `common_panel` | Common Interview Panel | `35` | Review & interview candidates across all domains. |
| `panel` | Support Panel | `30` | Review assigned candidates strictly within assigned `domain`. |
| `view_only` | View-Only Admin | `20` | Read-only view of applications and rosters across domains. |
| `user` | User | `10` | Public portal, event registration, study progress, profile, own payment lookups. |

---

## 2. Granular Permissions Matrix

| Subsystem / Route | `super_admin` | `admin` | `event_admin` | `community_moderator` | `common_panel` | `panel` | `view_only` | `user` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Users & Role Provisioning (`/admin/users`)** | ✅ | ✅* | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Global Chapter & Hiring Settings (`/admin/hiring-settings`)** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Unified Classified Logs (`/admin/operations/logs`)** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Payments Ledger & Approvals (`/admin/payments`)** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | Own email only (`r.Auth`) |
| **Events, Registrations & Exports (`/admin/events`)** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | Public view/reg |
| **Team Roster & Bulk Import (`/admin/team`)** | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | Public view (no token) |
| **Announcements Ticker (`/admin/notifications`)** | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | Public read |
| **Applications (All Domains)** | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ✅ (Read) | Own `/track/{id}` |
| **Applications (Assigned Domain Only)** | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ✅ (Read) | ❌ |
| **Review / Status / Attendance Mutations** | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |

---

## 3. Session Token Lifecycle (HS256 JWT)

Issued by Go (`POST /v1/auth/admin-google`) after verifying the Firebase ID token:

```json
{
  "uid": "<firebase-uid>",
  "role": "super_admin",
  "username": "Vinay Siddha",
  "email": "admin@example.com",
  "domain": "",
  "iat": 1798790000,
  "exp": 1798876400
}
```

### Dual-Layer Verification Flow
1. **Browser calls (`src/lib/go-client/core.ts`):** Sends `Authorization: Bearer <mlsc_admin_token>` (from `localStorage`, falling back to `session` cookie or Firebase `currentUser.getIdToken()`).
2. **Next.js SSR calls (`core.ts`):** Reads the `session` cookie and attaches **both** `Authorization: Bearer <token>` and `Cookie: session=<token>` when calling Go.
3. **Next.js middleware (`src/proxy.ts`):** Trims any quotes/whitespace on `JWT_SECRET`, validates HS256 signature, strips spoofed client `X-User-*` headers, injects verified claims (`X-User-Role`, `X-User-Username`, `X-User-Email`, `X-Panel-Domain`), and redirects invalid sessions to `/login` with diagnostic logging.
4. **Go `Authenticator` (`auth.go`):** Verifies either a Firebase Bearer ID token (resolving role from `users/{uid}` if no custom claim is set) **or** the HS256 `session` JWT. Rejections emit structured `slog.Warn("auth_rejected", "path", ..., "reason", ...)` without ever logging token values.

> [!CAUTION]
> **`JWT_SECRET` Parity Requirement:** Both `mlsc` and `backend-go` must bind `JWT_SECRET` to the **exact same Google Cloud Secret Manager entry**. A plain-text override in the App Hosting UI causes `ERR_JWS_SIGNATURE_VERIFICATION_FAILED` redirects immediately after login.
