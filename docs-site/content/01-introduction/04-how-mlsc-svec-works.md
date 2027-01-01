---
title: 'How MLSC SVEC Works'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '04-how-mlsc-svec-works'
description: 'Annual operating rhythm, chapter-based lifecycle, team onboarding pipeline, and platform communication channels.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# How MLSC SVEC Works

MLSC SVEC runs on a **chapter-based operating model** (currently **Chapter 4.0**), supported by automated digital workflows across our Next.js 16 + Go 1.23 platform.

---

## 1. Annual Operating Cycle

```mermaid
flowchart LR
    A["Jul – Aug<br/>Chapter Planning &<br/>Docs Audit"] --> B["Sep – Oct<br/>Recruitment Drive &<br/>Bulk Onboarding"]
    B --> C["Nov – Jan<br/>Workshops, Bootcamps &<br/>Study Sprints"]
    C --> D["Feb – Apr<br/>Flagship Hackathons &<br/>Tech Fest"]
    D --> E["May – Jun<br/>Handover, Secret Rotation &<br/>Chapter Archive"]
```

1. **Chapter Planning:** Leads configure the new chapter in **Global Settings** (`/admin/hiring-settings`), toggle `isHiringOpen` / `isTeamVisible`, update domain roadmaps, and refresh `docs.mlscsvec.com`.
2. **Recruitment & Onboarding:** Applicants submit at `/apply/`, panels score candidates in `/admin/applications/`, and selected members are bulk-imported via CSV on `/admin/team/` to receive **personalized onboarding links** (`/onboard/[token]`) and **shareable Digital IDs** (`/id/[id]`).
3. **Execution & Learning Sprints:** Events are published through `/admin/events/` (with Registrations Hub + Excel exports + automated reminders & feedback emails), alongside blog articles and study tracks.
4. **Flagship Events:** Hackathons, workshops, and showcases with Cashfree online checkout or manual UPI verification.
5. **Handover & Continuity:** Historical chapter data (e.g. Chapter `3.0` teams and applications) stays preserved and browsable via the **Chapter Switcher**, while credentials rotate cleanly for incoming leads.

---

## 2. How Our Digital Platform Connects Every Workflow

| Workflow | Public Surface | Admin / System Surface |
|---|---|---|
| **Live Announcements** | Top ticker bar (default: *MLSC Chapter 4.0*) | `/admin/notifications` (real-time override) |
| **Events & Check-In** | `/events/`, `/events/[id]/`, `/schedule/` | `/admin/events/`, `/admin/events/registrations/` (2-sheet `.xlsx` export) |
| **Recruitment** | `/apply/` (auto-gated by chapter `isHiringOpen`) | `/admin/applications/`, `/admin/attendance/`, `/admin/hiring-settings/` |
| **Teams & Digital IDs** | `/team/?chapter=4.0`, `/onboard/[token]`, `/id/[id]` | `/admin/team/` (Bulk CSV Import + onboarding email dispatch) |
| **Observability** | `/status/`, `/issue-tracker/` | `/admin/operations/logs` (**Unified Classified Logs** across 7 collections) |
| **Emails** | Branded **`MLSC SVEC`** (`Google Sans` HTML) | Triggered automatically by Go SMTP mailer on login, registration, onboarding, status & payment events |

---

## 3. Official Operating Channels

| Purpose | Channel | Access Policy |
|---|---|---|
| **Official Announcements** | Website ticker + WhatsApp Official Community | Broadcast by Admins |
| **Member & Community Collaboration** | Club community hub (`/community/`), WhatsApp & social channels | Verified members & campus students |
| **Code, Issues & PRs** | GitHub (`mlsc.svec` monorepo) | Core contributors & leads |
| **Production Operations** | `https://mlscsvec.com/admin/` (Role-gated) | Authorized RBAC roles only |
| **Single Source of Truth Docs** | [https://docs.mlscsvec.com](https://docs.mlscsvec.com) | Publicly accessible |
