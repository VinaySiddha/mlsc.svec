---
title: 'Team Structure & Chapter Roster'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '01-team-structure'
description: 'How MLSC SVEC organizes chapter-scoped teams (3.0 / 4.0), categories, wings, bulk CSV onboarding, and shareable Digital IDs.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Team Structure & Chapter Roster

MLSC SVEC organizes its core team using a **chapter-scoped hierarchy** stored in Firestore (`teamCategories` and `teamMembers`), allowing Chapter `3.0`, Chapter `4.0`, and future chapters to coexist cleanly without overwriting history.

---

## 1. Organizational Model

```mermaid
flowchart TD
    Club["MLSC SVEC"] --> Ch3["Chapter 3.0 (Archive)"]
    Club --> Ch4["Chapter 4.0 (Active)"]

    Ch4 --> Exec["Executive / Leadership"]
    Ch4 --> Tech["Technical Team"]
    Ch4 --> NonTech["Non-Technical Team"]

    Tech --> W1["Generative AI & LLMs"]
    Tech --> W2["Data Science & ML"]
    Tech --> W3["Cloud & DevOps (Azure)"]
    Tech --> W4["Web & App Development"]

    NonTech --> W5["Events & Operations"]
    NonTech --> W6["Public Relations"]
    NonTech --> W7["Media & Marketing"]
    NonTech --> W8["Creativity & Design"]
```

---

## 2. How Chapter Switching Works

- Each `teamMembers` document carries `chapter` (e.g. `"3.0"`, `"4.0"`), `categoryId`, `categoryName`, `subDomain` (wing), `role`, and `order`.
- **Public view (`/team/?chapter=4.0`):** Renders chapter switcher pills and respects the per-chapter **`isTeamVisible`** toggle in **Global Settings**.
- **Security:** Sensitive `onboardingToken` fields are automatically stripped on public `GET /v1/team` responses in Go.

---

## 3. Member Onboarding & Digital ID Lifecycle

```mermaid
sequenceDiagram
    actor Admin as Admin (/admin/team)
    participant Go as Go API (/v1/admin/team/import)
    participant Mail as Gmail SMTP (MLSC SVEC)
    actor Member as Team Member
    participant Web as /onboard/[token] & /id/[id]

    Admin->>Go: Bulk import CSV (name,email,role,wing,category)
    Go->>Go: Create chapter-scoped member docs + unique onboardingToken
    Go->>Mail: Send Google Sans Onboarding Invite email
    Member->>Web: Opens /onboard/[token]
    Member->>Go: Submits role, wing, category, photo & LinkedIn
    Go->>Mail: Sends Onboarding Completed email + Digital ID link
    Member->>Web: Shares Digital ID (/id/[id]) on LinkedIn or downloads card
```

- **Bulk Import Columns:** `name,email,role,wing,category` (header row recommended; headerless rows map in order `name, email, role, subDomain, categoryName`).
- **Digital ID Card (`/id/[id]`):** Dynamically shows the member's **Chapter**, **Role**, **Wing**, photo, and one-click **Share on LinkedIn** / **Copy Link** / **Download ID** actions.
- **Re-inviting or Editing:** Admins can resend single/bulk onboarding invites or dispatch profile edit links directly from `/admin/team`.
