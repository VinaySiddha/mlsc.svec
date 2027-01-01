---
title: 'Account & Access Management'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '03-account-and-access-management'
description: 'Admin authentication methods (Google & Email/Password), dual-layer JWT verification, Secret Manager hygiene, and offboarding.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Account & Access Management

MLSC SVEC protects all privileged routes and cloud resources using **named individual accounts**, **Firebase Authentication**, **Go-issued HS256 JWTs**, and **Secret Manager**.

---

## 1. Supported Admin Login Methods (`/login/`)

- **Google OAuth (`signInWithPopup`)** — primary recommended method.
- **Email & Password (`signInWithEmailAndPassword`)** — supported for Firebase Auth accounts holding an eligible admin/panel role in Firestore `users`.
- **Hardcoded passwords have been completely removed.** Legacy open account-creation scripts (`create-panels`) are deleted.

### What Happens on Login
1. Firebase authenticates the user and returns an ID token (`1h` TTL).
2. Go (`POST /v1/auth/admin-google`) verifies the token, reads `users/{uid}` (role, disabled flag, domain), and verifies the role is eligible (`super_admin`, `admin`, `event_admin`, `community_moderator`, `common_panel`, `panel`, `view_only`).
3. Go signs a **24-hour HS256 `session` JWT**, returns it in JSON, sets cookie headers, and sends an async **`Admin Login Alert`** email.
4. Frontend stores the token in `localStorage.mlsc_admin_token` and the `session` cookie so both browser calls and SSR (`src/proxy.ts` + `src/lib/go-client/core.ts`) stay authenticated.

---

## 2. Access Tier Summary

| Tier | Roles | Cloud & Portal Scope |
|---|---|---|
| **Root / Platform** | `super_admin` | Firebase `mlsc-30` Owner, Secret Manager, GitHub, `/admin/*` full control, `/admin/operations/logs`. |
| **Operations** | `admin` | Events, applications, analytics, team bulk import, payments, announcements, unified logs. |
| **Events** | `event_admin` | Events CRUD, Registrations Hub, Excel exports, check-in, reminders & feedback emails. |
| **Moderation** | `community_moderator` | Community flags and live announcement ticker (`/admin/notifications`). |
| **Hiring Panels** | `common_panel`, `panel`, `view_only` | Scoped applicant review (`panel` limited to assigned domain; `view_only` read-only). |
| **Members** | `user` | Public site, registrations, Study Hub, own profile & own payment history (`r.Auth`). |

---

## 3. Mandatory Security Controls & Offboarding

- **2FA Required:** Authenticator-based 2FA is mandatory on Google, GitHub, Firebase, and Cashfree admin accounts.
- **No Plain-Text `JWT_SECRET` Overrides:** Both `mlsc` and `backend-go` must reference `JWT_SECRET:latest` from Google Cloud Secret Manager.
- **Immediate Offboarding (≤ 24h):** When a member leaves office:
  1. Disable or downgrade their role in **`/admin/users`**.
  2. Revoke GitHub, Firebase/GCP IAM, and Cashfree Console access.
  3. Rotate shared secrets (`JWT_SECRET`, `GMAIL_APP_PASSWORD`, Cashfree keys, and any local `service-account.json` keys).
