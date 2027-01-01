---
title: 'New Admin Guide'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '04-new-admin-guide'
description: 'Complete walkthrough of the Bento Admin Portal, navigation sidebar, authentication flow, bulk team onboarding, unified logs, and security rules.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# New Admin Guide

Welcome to the **MLSC SVEC Admin Control Panel** (`https://mlscsvec.com/admin/`). This guide walks through signing in, navigating every sidebar section, running day-to-day workflows, and following mandatory security protocols.

---

## 1. Signing In

1. Click the **Admin** button in the top-right header of `mlscsvec.com` (or visit `/login/` directly).
2. Authenticate using either:
   - **Sign in with Google** (verified via Firebase Auth + Go RBAC), **or**
   - **Email & Password** (Firebase Auth account with an assigned admin/panel role in Firestore `users`).
3. On success, the Go API (`POST /v1/auth/admin-google`) issues a **24-hour HS256 JWT**:
   - Stored in `localStorage` (`mlsc_admin_token`) for browser Go API requests.
   - Stored in the `session` cookie for Next.js SSR and `src/proxy.ts`.
4. An automated **`Admin Login Alert`** email (`MLSC SVEC`, `Google Sans`) is dispatched to your address for security transparency.

> [!WARNING]
> If login displays **"Access Granted — Welcome"** and stays on `/login/`, delete the browser's old `session` cookie once and contact the Super Admin to confirm `mlsc` and `backend-go` share the identical `JWT_SECRET` in Secret Manager.

---

## 2. Bento Admin Sidebar Map

| Group | Item | Route | Key Capabilities |
|---|---|---|---|
| **Overview** | Dashboard | `/admin` | Quick operational hub across chapters & tools |
| **Overview** | Analytics | `/admin/analytics` | Application, event & engagement visualizations |
| **Events & People** | Events | `/admin/events`, `/admin/events/registrations`, `/admin/events/new` | Create/edit events, view registrant lists, check-in, export formula-safe `.xlsx`/`.csv`, send reminder/feedback emails |
| **Events & People** | Applications | `/admin/applications`, `/admin/attendance`, `/admin/hiring-settings`, `/admin/deadline` | Filterable KPI strip, panel scoring, attendance tracking, hiring toggle, deadline manager |
| **Events & People** | Users | `/admin/users` | Manage RBAC roles, disable/enable accounts, view user profiles & event history |
| **Events & People** | Team | `/admin/team` | Chapter-scoped roster, **Bulk Import CSV**, send onboarding invites & profile edit links |
| **Community & Finance** | Payments | `/admin/payments`, `/admin/payments/ledger` | Cashfree & manual UPI approvals, refunds, donation invoice resend, gateway toggle |
| **Community & Finance** | Announcements | `/admin/notifications` | Update live public website ticker in real time |
| **System** | Operations Center | `/admin/operations/logs` (+ activity, errors, bugs, moderation, users, contributors, pull-requests, ats-payments) | **Unified Classified Logs** aggregating 7 Firestore collections with search, severity filters, JSON inspector & CSV export |
| **System** | Global Settings | `/admin/hiring-settings` | Switch active chapter (`3.0`/`4.0`), toggle `isHiringOpen` & `isTeamVisible` per chapter |
| **System** | Platform Tools | Bulk Update, Internal Reg., Quiz Manager, Community, Home Page Config | Utility tools & CMS management |

### Header Quick Tools
- **Chapter Switcher (sidebar top):** Toggle the active chapter view (`3.0` / `4.0`) across admin data.
- **Quick Jump (`Ctrl K` / `⌘K`):** Instantly jump to any event, user, or admin page.
- **Refresh Button (`↻`):** Re-fetches fresh Server Component data without losing client state.
- **Bell Menu:** Quick link to Announcements and **Unified Logs**.

---

## 3. Core Day-to-Day Workflows

### Bulk Importing Team Members & Sending Onboarding Mails
1. Switch to the target chapter (e.g. `4.0`) in the sidebar.
2. Go to **`/admin/team` → Bulk Import CSV**.
3. Upload a `.csv` or paste rows formatted with headers:
   ```csv
   name,email,role,wing,category
   Aarav Sharma,aarav@example.com,Tech Lead,Web & App Dev,Technical Team
   ```
4. Toggle **Send onboarding emails automatically** and click Import.
5. Each member receives a unique `/onboard/[token]` link to finalize their role, wing, photo, LinkedIn, and **Digital ID** (`/id/[id]`).

### Exporting Event Registrants to Excel
1. Go to **`/admin/events/registrations`** (or open a specific event `/admin/events/[id]`).
2. Click **Export Excel (`.xlsx`)** or **CSV** — Go streams a formula-safe workbook directly from `/v1/admin/events/{id}/export`.

### Investigating Any System Issue
1. Open **`/admin/operations/logs`**.
2. Filter by **Category** (`Errors`, `Auth & Access`, `Payments`, `Team`, `Events`, `Applications`, `Emails`, `Bugs`, `Moderation`, etc.) and **Severity** (`info`, `warning`, `error`).
3. Click any row to expand full details and JSON metadata, or export filtered rows to CSV.

---

## 4. Mandatory Admin Security Rules

1. **Enforce 2FA** on Google, GitHub, and Firebase Console accounts.
2. **Least Privilege:** Assign `panel`, `event_admin`, or `community_moderator` instead of `super_admin` whenever possible.
3. **Never Share Credentials or Tokens:** Do not copy `localStorage.mlsc_admin_token` or `session` cookies into chats, issues, or screenshots.
4. **Rotate Immediately on Exposure:** If a secret or service key is accidentally shared, notify the Super Admin immediately to rotate it in Secret Manager / IAM.
5. **Offboard Within 24 Hours:** Demote or disable exiting leads on `/admin/users` and revoke GitHub/Cloud Console access right after handover.
