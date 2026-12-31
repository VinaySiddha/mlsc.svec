# Admin Bento Command Center Redesign — Design Spec

**Date:** 2026-12-31  
**Status:** Draft — Pending User Review  
**Direction:** Option B — Bento Command Center (3-phase rollout)

## 1. Goals & Scope

Redesign the MLSC SVEC admin experience so event organizers can immediately find every event's registrant list, export a clean formatted 2-sheet Excel (`.xlsx`) workbook, inspect any attendee or user profile (via quick slide-over preview or full page), and navigate a cleaner, calmer left-side navigation bar.

### Out of Scope
- Changing Firestore collection schemas or breaking existing `createEvent` / `updateEvent` / `checkInRegistrantAction` contracts.
- Rewriting public-facing pages (`/`, `/events`, `/profile/[username]`).
- Multi-instance Redis rate limiting or Firestore security rules (tracked separately).

## 2. Phase 1 — Admin Shell, Left Sidebar & Command Palette (`Ctrl+K`)

### Current Problems
- `src/components/admin-layout-shell.tsx` injects large `<style dangerouslySetInnerHTML>` blocks with `!important` overrides.
- `src/components/app-sidebar.tsx` has 9+ ungrouped items with `Operations Center` nesting 8 sub-items.
- Notification bell displays hardcoded mock notifications.
- `src/app/admin/events/page.tsx` allows only `super_admin` and `event_admin`, whereas `app-sidebar.tsx` shows Events to `admin` as well (mismatch).

### Design
- **Remove inline `<style>` hacks** from `AdminLayoutShell`; use consistent Tailwind dark-mode tokens (`#050507` canvas, `#0B0B0D` bento cards, `border-white/[0.08]`, `#4285F4` accent).
- **Floating card sidebar rail** (`collapsible="icon"` with tooltips):
  - Compact header: Chapter switcher + Role badge pill.
  - **4 clear navigation groups:**
    1. **Overview:** Dashboard (`/admin`), Analytics (`/admin/analytics`)
    2. **Events & People:**
       - Events (`/admin/events`) with collapsible children: *All Events* (`/admin/events`), *Registrations Hub* (`/admin/events/registrations`), *Create Event* (`/admin/events/new`)
       - Applications (`/admin/applications`) with *All Applications*, *Attendance*, *Hiring Settings*, *Deadline*
       - Users (`/admin/users`)
       - Team (`/admin/team`)
    3. **Community & Finance:** Payments (`/admin/payments`), Announcements (`/admin/notifications`), Community (`/admin/community`)
    4. **System:** Operations Center (`/admin/operations` — single hub link with tabs instead of 8 nested sidebar links!), Platform Tools (`/admin/bulk-update`, `/admin/internal-registration`, `/admin/quizzes`, `/admin/home`)
  - Footer: User card linking to `/admin/users/[uid]` (when available) + Logout.
- **Role access alignment:** Unify `EVENT_ADMIN_ROLES` across `app-sidebar.tsx` and `/admin/events/*` (`super_admin`, `admin`, `event_admin`) so sidebar links never redirect unexpectedly.
- **Command Palette (`Ctrl+K` / `Cmd+K`):**
  - Built using existing shadcn `Dialog` (`src/components/ui/dialog.tsx`) with zero new UI dependencies.
  - Searches pages, events (by title/category), and users (by name/email/roll no.), jumping directly to `/admin/events/[id]`, `/admin/events/edit/[id]`, or `/admin/users/[id]`.
- **Header cleanup:** Trigger button + clean breadcrumbs + `Search... (Ctrl+K)` button + compact role/chapter badge. Replace mock notification dropdown items with an honest empty/real-data state backed by existing `getNotifications()` (or link to `/admin/notifications`).

## 3. Phase 2 — Events Hub, Registrations Workspace & 2-Sheet Excel Export

### A. `/admin/events` (Events Directory)
- Replace the minimal 4-column table in `src/components/events-table.tsx` with a clean bento table/card view featuring:
  - Search bar + filter pills (`All`, `Open`, `Closed`, category filter).
  - Columns: Event (thumbnail + title + category pill), Date & Venue, **Registrants** (live `registered / capacity` + attendance progress bar), Status (`Open`/`Closed`), and **explicit action buttons**:
    - **Registrants** button (with icon + label, links to `/admin/events/[id]`)
    - **Excel** icon button (1-click `.xlsx` download)
    - Overflow menu: *Edit Event*, *Copy Public Link*, *Delete Event*
- Server helper adds `registrationCount` and `checkedInCount` per event using existing subcollections `events/{id}/registrations` (using Firestore count aggregation or parallel reads without exposing full PII lists on the directory page).

### B. `/admin/events/registrations` (New Registrations Hub)
- Dedicated sidebar destination so organizers never have to hunt for a registrant list.
- Top bento summary cards: Total Events, Total Registrations, Total Checked In, Overall Attendance Rate.
- Event selector cards/list showing each event's live registrant count, attendance ring/bar, Open/Closed badge, **Open List**, and **Export `.xlsx`** button.

### C. `/admin/events/[id]` (Event Registrations Detail — Tabbed Bento Workspace)
Split the current 1,321-line monolith into focused modular components under `src/components/admin/events/`:
- `event-registrations-header.tsx`: Back link, event title, status badge, date/venue metadata, primary actions (**Scan QR**, **Export Excel (.xlsx)** split button with CSV fallback, **Copy Emails**, **More** menu).
- `event-registrations-bento.tsx`: Top bento analytics strip using existing `recharts`:
  - Total Registered (with fill-rate bar vs capacity)
  - Checked In / Present count
  - Attendance Rate ring (`PieChart` donut)
  - Branch breakdown horizontal bars
- `event-registrations-tabs.tsx` (using `src/components/ui/tabs.tsx`):
  1. **Registrants** — Search (name/email/roll no./phone), Branch/Year/Status filters, clear filters chip, clean table with avatar, contact quick-copy, check-in toggle switch, **click row → opens Attendee Slide-Over**, delete action.
  2. **Attendance** — Live QR Scanner (`QRScanner`), Bulk Roll-Number Check-In, Reset Attendance (with confirmation dialog).
  3. **Analytics** — Detailed Recharts breakdown by Branch, Year, Check-in status, and registration timeline.
  4. **Emails** — Send Reminders, Send Feedback Request (disabled with hint if no feedback link), Copy All / Filtered Emails.

### D. 2-Sheet Excel Export (`.xlsx`)
- Add `exceljs` dependency (avoid older vulnerable `xlsx` builds).
- New authenticated server API route: `GET /api/admin/events/[id]/export?format=xlsx` (and optional `format=csv`):
  - **Auth guard:** Calls `AuthService.getSessionUser()` directly; requires `super_admin`, `admin`, or `event_admin` (returns `401`/`403` otherwise).
  - **Formula injection defense:** Prefix cell string values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'` when exporting untrusted user text.
  - **Filename sanitization:** Slugified event title + `-registrations.xlsx`.
  - **Sheet 1 — `Registrants`:**
    - Frozen styled header row with autoFilter and auto-fit column widths.
    - Columns: `#`, `Name`, `Roll No`, `Email`, `Phone`, `Branch`, `Year`, `Status` (`Present` / `Absent`), `Check-in Time`, `Registered At`.
    - Subtle conditional fill color on Status cell (green for Present, muted gray for Absent).
  - **Sheet 2 — `Branch & Year Summary`:**
    - Event metadata block (Title, Date, Time, Venue, Exported At).
    - KPI summary block (Total Registered, Present, Absent, Attendance Rate %).
    - **By Branch** table (Branch, Registered, Present, Absent, Attendance %).
    - **By Year** table (Year, Registered, Present, Absent, Attendance %).

## 4. Phase 3 — Attendee Slide-Over Preview & Full `/admin/users/[id]` Profile

### A. `AttendeeProfileDrawer` (`src/components/admin/attendee-profile-drawer.tsx`)
- Uses existing `Sheet` (`src/components/ui/sheet.tsx`), opening from the right without losing scroll position or active table filters on `/admin/events/[id]`.
- Shows:
  - Avatar, Display Name, Roll No., Branch & Year badges, Role badge (if registered user doc exists).
  - Quick actions: Email (`mailto:`), Phone (`tel:`), Copy Email/Roll No., live **Present / Absent** check-in toggle, Remove from event.
  - Registration details: Registered At, Check-in Time, Event Name.
  - **Full Profile button** → links to `/admin/users/[id]` (matching by `userId` when present, or lookup by email/uid).

### B. Dedicated Admin User Profile Page (`/admin/users/[id]/page.tsx`)
- Accessible from:
  - `AttendeeProfileDrawer` ("Open Full Profile")
  - `UsersTable` in `/admin/users` (clicking any user row or name)
  - `Ctrl+K` Command Palette search
- Layout (Option B bento grid):
  - **Header card:** Avatar, Name, `@username`, Email, Roll No., Branch/Year, Role badge, Disabled indicator, Quick edit/role controls (respecting admin permissions).
  - **Stats bento row:** Events Registered, Events Attended, Attendance Rate %, Member Since.
  - **Tabs:**
    1. **Overview & Event History:** Chronological table/timeline of every MLSC event the user registered for (Event, Date, Status, Check-in Time) with links straight to `/admin/events/[id]`.
    2. **Account & Access:** Role assignment, domain (if panel), phone, branch, bio, account enable/disable toggle.
- Server action `getAdminUserProfile(identifier)` in `src/app/actions/user-profile-actions.ts`:
  - Protected by `AuthService.getSessionUser()` (admin roles only).
  - Uses `getAdminFirestore()` (Admin SDK) to fetch user doc + aggregate event registrations by `userId` or `email` cleanly without relying on loose client Firestore rules.
  - Handles missing user docs gracefully (e.g., guest event registrant with no `users` doc still displays their registration info & matching events cleanly).

## 5. Error Handling & Edge Cases
- **Empty states:** Clear illustrations/hints for events with 0 registrants, filtered search returning 0 rows, or users with no event history.
- **Role guards:** Every new page (`/admin/events/registrations`, `/admin/users/[id]`), API route (`/api/admin/events/[id]/export`), and server action verifies `session` JWT role.
- **Excel export errors:** Returns clean JSON error (`401`/`403`/`404`/`500`) and shows a destructive toast instead of downloading a broken file.
- **Large events:** Use server-side export route streaming `workbook.xlsx.writeBuffer()` with safe timeouts; keep registrant table filtering memoized client-side (handles thousands of rows smoothly).

## 6. Verification Plan
1. `node node_modules/typescript/bin/tsc --noEmit` passes with exit code `0`.
2. Unit test for the `.xlsx` generator confirming:
   - Exact 2 sheets (`Registrants`, `Branch & Year Summary`).
   - Accurate branch/year counts and attendance %.
   - Formula injection characters (`=SUM(...)`) are neutralized.
3. Unit test confirming `/api/admin/events/[id]/export` returns `401` unauthenticated and `403` for non-event-admin roles.
4. `npm run build` succeeds cleanly.
5. Check all 3 flows visually in the browser:
   - Sidebar navigation + `Ctrl+K` palette
   - `/admin/events` → `/admin/events/registrations` → `/admin/events/[id]` tabs + `.xlsx` download
   - Clicking a registrant opens the slide-over drawer → "Open Full Profile" navigates to `/admin/users/[id]`
