---
title: 'Technical Team Structure'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '03-technical-team'
description: 'Architecture domains, developer tracks, engineering leads, and codebase responsibilities.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Technical Team Structure

The Technical Division is responsible for architecting, writing, testing, deploying, and maintaining all software infrastructure across MLSC SVEC.

---

## 1. Technical Domain Breakdown

| Domain | Key Technical Stacks & Deliverables |
|---|---|
| **1. Full-Stack Web & App Systems** | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, `src/lib/go-client/`, Go 1.23 REST APIs |
| **2. Cloud & DevOps** | Firebase App Hosting (`mlsc` & `backend-go`), Google Cloud Run, Secret Manager, Docker (distroless Go), Envoy CDN, SEO/ISR |
| **3. Generative AI & Data Science** | Google Gemini API (server-side in Go), structured schema validation, prompt-injection delimiters, ATS analysis & candidate insights |
| **4. Backend Microservices & Ops** | Go 1.23 + Chi v5 (18 modules), Firestore (`asia-south1`), Cashfree PG + HMAC webhooks, Excelize exports, `Google Sans` SMTP mailer, Unified Classified Logs |
| **5. Open Source & Study Tracks** | Domain roadmaps (`/domains/`), Study Hub (`/study/`), GitHub PR triage (`/contribute/`), technical blog (`/blog/`) |

---

## 2. Engineering Lead & Contributor Roles

- **Technical Lead:** Sets coding standards, manages repository & Cloud Run/App Hosting access, approves PRs, conducts architectural reviews.
- **Frontend Engineers:** Build accessible UI components with Next.js 16, Tailwind CSS, and Radix UI / shadcn/ui, calling Go through `src/lib/go-client/`.
- **Backend & Cloud Engineers:** Build modular Go 1.23 Chi services, manage Firestore models (25 collections), enforce RBAC & HMAC verification, and configure Secret Manager & CDN caching.
- **AI/ML Engineers:** Integrate server-side Gemini API endpoints in Go (`internal/modules/ai` & `ats`) with strict input caps, prompt-injection boundaries, and schema validation.
