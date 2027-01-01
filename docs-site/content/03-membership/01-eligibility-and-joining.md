---
title: 'Eligibility & Joining Process'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '01-eligibility-and-joining'
description: 'Who can join MLSC SVEC, chapter hiring gates, application flow, and onboarding into Chapter 4.0.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Eligibility & Joining Process

MLSC SVEC welcomes curious, builder-minded students across **all engineering branches** at Sri Vasavi Engineering College (CSE, AIML, CAI, CST, ECE, EEE, ME, CE).

---

## 1. Eligibility Criteria

- **Active Enrollment:** Currently enrolled undergraduate student at SVEC.
- **No Minimum GPA Gate:** Curiosity, consistency, and willingness to build matter more than grades or prior badges.
- **Open Tracks:** Technical domains (Generative AI, Data Science & ML, Cloud & DevOps, Web & App Dev) and Non-Technical domains (Events & Operations, Public Relations, Media & Marketing, Creativity & Design).

---

## 2. End-to-End Joining Journey

```mermaid
flowchart LR
    A["Check Hiring Status<br/>(/apply/)"] --> B["Submit Application<br/>(POST /v1/applications)"]
    B --> C["Confirmation Email<br/>(MLSC SVEC · Ref ID)"]
    C --> D["Panel Evaluation<br/>(/admin/applications/)"]
    D --> E["Bulk Team Import<br/>(/admin/team/)"]
    E --> F["Onboarding Link<br/>(/onboard/[token])"]
    F --> G["Digital ID Issued<br/>(/id/[id])"]
```

1. **Hiring Window Check:** `/apply/` checks the active chapter's `isHiringOpen` toggle in real time (currently **Chapter 4.0 — hiring closed** until the next cycle opens).
2. **Submit Application:** Fill out personal details, preferred technical/non-technical wings, and portfolio/GitHub links. You receive an instant Reference ID and a branded confirmation email.
3. **Panel Review & Interview:** Authorized domain panels score candidates on technical/domain skills, problem solving, communication, and collaboration.
4. **Onboarding & Digital ID:** Selected members receive a personalized `/onboard/[token]` link to finalize their **role, wing, photo, and LinkedIn**, automatically unlocking their shareable **Digital ID card** (`/id/[id]`).

> [!NOTE]
> Even when core team hiring is closed, **anyone can participate** in public workshops (`/events/`), explore domain roadmaps (`/domains/`), follow the Study Hub (`/study/`), read technical articles (`/blog/`), and contribute via `/contribute/`.
