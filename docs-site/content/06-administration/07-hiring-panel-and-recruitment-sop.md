---
title: 'Hiring Panel & Recruitment SOP'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '07-hiring-panel-and-recruitment-sop'
description: 'Chapter 4.0 SOP for opening hiring, configuring panels, evaluating applications in /admin/applications, finalizing hires, and bulk team onboarding.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Hiring Panel & Recruitment SOP

This SOP defines the exact workflow for **Super Admins**, **Admins**, and **Interview Panels** using the live **Go-backed recruitment pipeline** (current active chapter: **`4.0`**, default **`isHiringOpen: false`**).

---

## 1. Roles & Accessible Routes

| Role | Responsibilities | Routes |
|---|---|---|
| **Super Admin / Admin** | Configure active chapter, toggle hiring, set deadline, manage panels, bulk update statuses, finalize cycle, bulk import hired members into `/admin/team`. | `/admin/hiring-settings`, `/admin/deadline`, `/admin/applications`, `/admin/bulk-update`, `/admin/interview-analytics`, `/admin/team` |
| **Common Panel** | Evaluate & score candidates across all domains. | `/admin/applications`, `/admin/application/[id]`, `/admin/attendance` |
| **Support Panel (`panel`)** | Evaluate & score candidates strictly inside their assigned domain. | `/admin/applications`, `/admin/application/[id]`, `/admin/attendance` |
| **View-Only Admin** | Read-only observation of rosters and candidate dossiers. | `/admin/applications`, `/admin/application/[id]` |
| **Applicant** | Submit application when hiring is open and receive confirmation emails. | `/apply/` |

---

## 2. End-to-End Cycle Workflow

```mermaid
flowchart LR
    P1["1. Configure Chapter 4.0<br/>(/admin/hiring-settings)"] --> P2["2. Open /apply/<br/>(POST /v1/applications)"]
    P2 --> P3["3. Panel Scoring &<br/>Attendance Tracking"]
    P3 --> P4["4. Sync Reviewed &<br/>Bulk Status Update"]
    P4 --> P5["5. Finalize Cycle &<br/>Bulk CSV Team Import"]
    P5 --> P6["6. Onboarding Emails &<br/>Digital IDs (/id/[id])"]
```

### Phase 1 — Setup (`Global Settings`)
1. Open **`/admin/hiring-settings`** (top-level **Global Settings** in sidebar).
2. Confirm **Active Chapter** (e.g., `4.0`) — live `chapterCounts` show existing records per chapter.
3. Set the deadline (`/admin/deadline`).
4. Provision panel accounts in **`/admin/users`** (`panel` + domain, or `common_panel`).
5. Flip **`isHiringOpen`** to `true` only when ready to accept applications.

### Phase 2 — Intake & Tracking
- Public submissions hit `POST /v1/applications` (Go generates a Reference ID, stores the doc tagged with the active chapter, and sends the **`Application Received`** email in `Google Sans`).
- Internal registrations use `/admin/internal-registration` (`POST /v1/applications/internal`).
- Legacy docs missing `isArchived` are automatically included (Go filters `isArchived == true` in memory instead of dropping documents in Firestore).

### Phase 3 — Evaluation & Filtering (`/admin/applications`)
- Use the **6-card KPI strip** (`Total`, `Attended`, `AI Rec` for Super Admin, `★ Selected`, `Received`, `Hired`) backed by aligned plural `filterCounts`.
- Open `/admin/application/[id]` to review details, mark attendance, toggle recommendation, and save scores (`POST /v1/admin/applications/{id}/review`).
- Use **Export CSV / Excel / PDF** directly from the filter toolbar.

### Phase 4 — Finalization & Team Onboarding
1. Run **Sync Reviewed** (`POST /v1/admin/applications/sync-reviewed`) or **Bulk Update Status** (`bulk-status`, `bulk-ids`, `bulk-csv`) — triggers branded **`Application Status`** emails automatically.
2. Export hired candidates and run **Bulk Import CSV** on **`/admin/team`** (`name,email,role,wing,category`) targeting the active chapter (`4.0`).
3. Keep **Send onboarding emails automatically** enabled — every new member receives a unique `/onboard/[token]` link to finalize their wing/role/photo/LinkedIn and unlock their **Digital ID** (`/id/[id]`).
4. Flip **`isHiringOpen`** back to `false` in **Global Settings** when the cycle closes.

---

## 3. Target SLAs

- **Confirmation Email:** Sent asynchronously immediately on `POST /v1/applications` (typically `< 5s`).
- **Panel Evaluation SLA:** Within **48 hours** of interview completion.
- **Final Cycle Decision & Onboarding Invite:** Within **7 days** of closing the drive.
