---
title: 'Main Web Portal Specification'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '03-main-web-portal'
description: 'Complete architecture and route specification for the flagship mlscsvec.com Next.js 16 + Go 1.23 platform.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Main Web Portal Specification

---

## 1. Overview
The **MLSC SVEC Web Portal** (`https://mlscsvec.com`) is the central digital platform for the club — powering public discovery, chapter-scoped team directories, event registration & check-in, recruitment workflows, Digital IDs, study tracks, blog articles, Cashfree/UPI payments, and a unified Bento Admin Operations Center.

---

## 2. Core Route Map

| Route | Rendering / Cache | Purpose |
|---|---|---|
| `/` | ISR (`revalidate = 3600`) | Hero showcase, ambassadors, domains carousel, gallery, testimonials |
| `/about/`, `/contact/`, `/projects/` | Static / SSG | Club overview, FAQ & contact form, showcase |
| `/events/`, `/events/[id]/`, `/schedule/` | ISR (`revalidate = 300`) | Live events from Go API, details, speakers, timeline, registration |
| `/team/` | Dynamic (`?chapter=`) | Chapter-scoped team directory with `isTeamVisible` gate |
| `/domains/`, `/domains/[slug]/` | SSG (8 tracks) | Technical & non-technical roadmaps |
| `/blog/`, `/blog/[slug]/` | SSG (22+ articles) | Editorial technical articles (`src/lib/blog-posts.ts`) |
| `/study/`, `/study/[courseId]/` | Static + Client sync | Study tracks, progress & leaderboard |
| `/apply/` | Dynamic | Recruitment portal gated by active chapter hiring status |
| `/onboard/[token]/` | Dynamic | Member onboarding form (role, wing, LinkedIn, Digital ID) |
| `/id/[id]/` | Dynamic | Shareable Digital ID card |
| `/login/` | Dynamic | Admin Google & Email/Password login verified by Go API |
| `/admin/*` | Protected (`src/proxy.ts`) | Dashboard, Analytics, Events, Registrations Hub, Applications, Team Bulk Import, Payments, Global Settings |
| `/admin/operations/logs/` | Protected (`admin` / `super_admin`) | Unified classified logs viewer across 7 Firestore collections |
| `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` | App Router Metadata | Dynamic SEO sitemap, crawler rules & PWA manifest |

---

## 3. Technology Stack
- **Frontend (`mlsc`):** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS, Radix UI / shadcn/ui, Framer Motion, Recharts, `jspdf` / `papaparse`.
- **Backend (`backend-go`):** Go 1.23, Chi v5, Firebase Admin Go SDK, Excelize v2, Cashfree PG (`2023-08-01`), Gmail STARTTLS (`Google Sans` templates), Google Gemini API.
- **Database & Hosting:** Cloud Firestore (`asia-south1`, 25 collections), Firebase App Hosting + Cloud Run (`us-central1`), Secret Manager, ADC.

---

## 4. Ownership & Repositories
- **Repository:** `mlsc.svec` (monorepo: `src/`, `backend-go/`, `docs-site/`)
- **Frontend Backend ID:** `mlsc` (`apphosting.yaml`)
- **Go API Backend ID:** `backend-go` (`firebase.json` + `backend-go/apphosting.yaml`)
- **Live Go API URL:** `https://backend-go-376409105264.us-central1.run.app`
