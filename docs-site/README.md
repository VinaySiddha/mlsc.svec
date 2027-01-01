# MLSC SVEC Documentation Platform (`docs-site`)

> **Single Source of Truth Knowledge Base for MLSC SVEC**  
> Primary Subdomain: **`https://docs.mlscsvec.com`**  
> Production Portal: **`https://mlscsvec.com`**

---

## Quick Start

From the **repository root** (`mlsc.svec`):
```powershell
npm run docs:dev
```
Or directly inside `docs-site/`:
```powershell
cd docs-site
npm install
npm run dev
```
The documentation portal starts at **`http://localhost:3001`**.

### Type Check & Production Build
```powershell
cd docs-site
npm run typecheck
npm run build
npm run start
```

---

## Deployment (`docs.mlscsvec.com`)

Recommended: Deploy as a **Firebase App Hosting** backend in project `mlsc-30` with `rootDir: "docs-site"` (matching `backend-go/`), or any Next.js host (Cloud Run / Vercel) pointing to `docs-site/`:
- **Build command:** `npm run build`
- **Start command:** `npm run start`
- **Custom domain:** `docs.mlscsvec.com`

---

## Content Structure

All indexed articles live under numbered folders in `content/` (automatically added to the sidebar, Table of Contents, Prev/Next pager, and search modal):

```text
docs-site/content/
├── 01-introduction/
├── 02-getting-started/
├── 03-membership/
├── 04-teams-and-roles/
├── 05-events/
├── 06-administration/
├── 07-technical-documentation/   # Overhauled for Next.js 16 + Go 1.23 + App Hosting (01–11)
├── 08-projects/
├── 09-guidelines-and-policies/
├── 10-faqs/
└── 11-handover-and-continuity/
```

To add a new article:
1. Place a `.md` file inside the appropriate numbered folder with `title`, `description`, `slug`, `status`, and `publishedAt` frontmatter.
2. Run `npm run typecheck && npm run build` inside `docs-site/` to verify clean rendering.

> **Note:** Legacy root-level files in `content/` (`CLOUDFLARE_*.md`, `DEPLOYMENT_READY.md`, `PERMISSIONS_TROUBLESHOOTING.md`) are **not** indexed by `src/lib/docs.ts` and reflect historical setups.
