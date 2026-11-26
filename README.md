# Enterprise CRM Frontend

React + TypeScript + Vite frontend for the NestJS CRM backend at `../CRM`.

## Current status

Phases A–K are implemented: design system, authentication shell, dashboard, customers/contacts, leads, pipelines/deals, tasks/activities/calendar, organization/RBAC, communications, analytics/reports and system settings. The navigation entries for **Workflows, Audit Logs, Custom Fields and Tags** remain explicit "not yet connected" placeholders — no placeholder data is displayed.

No live API workflow verification was possible without PostgreSQL, Redis and a configured backend; see `AUDIT.md`.

## Stack

React 18, TypeScript, Vite 6, Tailwind CSS 3, shadcn/ui-style Radix components, React Router 7, TanStack Query 5, React Hook Form, Zod 4, Recharts, Lucide React, Sonner, socket.io-client.

## Architecture

```
Browser (React + Router + TanStack Query)
  → typed API client (Bearer token in memory, 401 → refresh → retry)
  → NestJS REST API (/api/v1)
      → Prisma → PostgreSQL (tenant-scoped tables)
      → Redis/BullMQ (queues) + Socket.IO /notifications (real events)
```

## Run locally

```bash
cp .env.example .env
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:3000/api/v1`

Set `VITE_API_BASE_URL` in `.env` to point at a different backend.

## Verification performed

```bash
npm run typecheck   # passed
npm run build       # passed
npm audit           # 0 vulnerabilities
```

Browser smoke test against the Vite dev server (`http://localhost:5173/login`):
- login page renders; all 38 protected routes redirect to `/login` when unauthenticated;
- theme toggle switches `document.documentElement` between `dark` and light;
- empty submit shows Zod validation messages;
- valid submit with the backend offline surfaces the API error toast ("Failed to fetch");
- no browser console errors in the unauthenticated flows.

Authenticated CRUD, drag-and-drop, provider interactions and mobile drawer behaviour remain BLOCKED without a running backend.

## Authentication strategy

Access and refresh tokens are kept **in memory only** (module-scoped in `src/lib/api/client.ts`). They are never written to `localStorage`/`sessionStorage`. The API client sends `Authorization: Bearer <accessToken>`, and on a 401 transparently calls `POST /auth/refresh` once with the refresh token, retries the original request, and signs the user out if rotation fails. Because tokens are memory-only, a full page reload requires signing in again; persistent sessions would require an httpOnly-cookie backend-for-frontend.

Email verification is enforced server-side; unverified sessions are routed to `/verify-email` and can only call the small set of endpoints the backend marks as unverified-safe.

## Structure

- `src/lib/api/` — typed request client, envelope/error types, auth endpoints
- `src/providers/` — theme, auth/session, TanStack Query providers
- `src/components/ui/` — reusable shadcn-style primitives
- `src/components/layout/` — sidebar, header, app shell, theme toggle
- `src/components/auth/` — protected route wrapper
- `src/config/navigation.ts` — permission-aware navigation model
- `src/pages/` — auth flows, dashboard, CRM modules, communications, reporting and system settings
- `AUDIT.md` — Phase L audit checklist, test matrix and known blockers

## Files, Integrations & System Settings (Phase K)

- Files: paginated list with search, server-side entity filters plus client-side type/date filters (the backend has no date filter), multipart upload with client pre-checks and backend signature validation, download, safe image/PDF preview and delete confirmation. Storage is local to the backend — no cloud claims are made and server paths are not rendered.
- Integrations: provider configuration CRUD with JSON config and write-only encrypted credentials; status reflects the stored record. No connection test or sync execution is offered because the backend has no such endpoint.
- API keys: scoped key creation with one-time plaintext display, list with status/expiry/last-used, and revoke confirmation. Hashes are never shown.
- Webhooks: subscription CRUD, enable/disable, event lists, delivery history and retry. Signing secrets are shown once at creation and never read back.
- Organization settings: tenant profile and the arbitrary JSON settings object persisted by `/settings`; no invented time-zone/locale/branding fields.

## Reports & Advanced Analytics (Phase J)

- Analytics section uses server-side aggregations only: `/analytics/sales`, `/leads`, `/pipelines`, `/revenue`, `/teams`, `/customers`. Date presets (today, 7/30/90 days, this/previous month, all, custom) map to ISO `from`/`to` on those endpoints; `teamId` is supported where the backend accepts it.
- Operations counts come from real `/tasks` and `/activities` list metadata because no task/activity aggregation endpoint exists; the UI states this explicitly.
- Reports support create/edit/delete, status polling while PENDING/PROCESSING, filters (date range, owner, team, status, entity for CUSTOM) and authenticated download of backend-generated XLSX/CSV/PDF files. No client-side export generation is performed.

Backend gaps: no lead-score distribution aggregation, no customer segmentation endpoint, no task/activity aggregation, no email/attribution analytics, and report owner/team filters require IDs not selectable in the UI yet.

## Notifications, Email & WhatsApp (Phase I)

- Notification center: paginated list, unread/read filters, client-side type and date filters, mark read/all, delete, detail dialog with links to related CRM records. The header shows a cached unread count refreshed by polling and invalidated by the backend's `notification` WebSocket event on `/notifications`.
- Email: message history with status badges, compose form with contact suggestions and optional templates, detail dialog. `QUEUED` is shown explicitly as *not yet delivered*. No retry endpoint exists on the backend, so none is offered.
- WhatsApp: message list with direction/status filters, compose text or approved-template messages with customer phone suggestions, detail dialog. `QUEUED` is shown as provider-unconfirmed. No provider secrets are present in the frontend.
- Existing customer/lead/deal/contact detail pages already show communication records where the backend supports them (customer timeline includes email and WhatsApp).

Backend gaps: notification list supports only `unread` server-side; there is no single-email endpoint or email retry endpoint; no WhatsApp template catalogue endpoint; notes cannot be filtered by contact; email/WhatsApp have no contact-level list filters. No provider calls were made during testing.

## Organization, Users & RBAC (Phase H)

- Employees: paginated table with search/status/role/team/department filters; create/edit, status changes, role and team replacement, detail page. Sensitive fields (password hashes, tokens, recovery hashes) are never requested or rendered.
- Teams: list/create/edit/delete with member counts; detail page supports adding/removing members with `MEMBER`/`LEAD` roles.
- Departments: list, hierarchy tree, create/edit/delete and detail page with employees and child departments.
- Roles & permissions: role list/create/edit/delete, permission matrix grouped by resource, role members. Non-admins can only toggle permissions they already hold, and privileged role actions are disabled in the UI and rejected by the backend.
- Profile & Security: profile editing, email verification status/resend, password change, TOTP setup/verify/disable, one-time recovery-code display/regeneration, session list and global logout.

Backend gaps: department `managerId` is accepted by the DTO but ignored by the service; there is no team–department relation; permissions are read-only from the UI because the catalogue is canonical and mutation endpoints are restricted to restoring/removing catalogue entries.

## Tasks, Activities & Calendar (Phase G)

- Tasks: paginated table with search, status/priority/assignee/overdue/relation filters, sorting, configurable actions, complete/reopen, delete, detail page with reminders. Reminders are created and removed through the real BullMQ-backed endpoints; no frontend scheduler exists.
- Activities: table and timeline views, type/relation/date filters, create/edit/delete and detail dialog. Editing intentionally cannot change related records because the backend ignores them on update.
- Calendar: month, week and day views composed from real `GET /tasks` (`dueBefore` plus client-side range filtering) and `GET /activities` (`from`/`to`) records. No calendar-specific backend endpoint or recurring events are assumed. Event details link to the underlying task/activity.
- Task mutations invalidate dashboard task queries so the Phase C Tasks Overview stays consistent.

Backend gaps: tasks cannot be filtered by `contactId`; there is no reopen endpoint (reopen uses PATCH status) and no recurrence. Activities have no completion state — `occurredAt` is the event time.

## Pipelines & Deals (Phase F)

- Pipelines list/create/edit/delete with default-pipeline control, stage counts and deal counts. Detail page manages stages (create, edit, delete, reorder) through the real reorder endpoint.
- Kanban board renders one column per stage with deal cards, per-stage totals and counts, search and owner filtering. Cards are draggable only when `deals:write` is held; drops call `POST /deals/:id/move-stage` with optimistic update and rollback on failure.
- Deals table with pagination, debounced search, pipeline/stage/status/owner/customer filters, sorting and configurable columns. Deal forms and detail pages use supported fields, stage history, activities and notes.
- Win/lose flows explain that the deal is moved to the pipeline's Closed Won/Lost stage and that no other records are created; confirmation is required and submissions are guarded against duplicates.

Backend facts: pipeline value is not returned by any endpoint (board totals are computed from real deal records); deals have no contact relation; `GET /pipelines/:id` includes stages (there is no `GET /pipelines/:id/stages`).

## Leads (Phase E)

- Paginated table with debounced search, status/source/owner/score filters, supported sorting and user-configurable visible columns. No bulk actions: the backend exposes none.
- Create/edit dialogs use Zod schemas matching `CreateLeadDto`/`UpdateLeadDto`; owner, team, customer and tag options are permission-gated.
- Detail page shows lead fields, score snapshots with the backend's `rules-v1` reasons, qualify/disqualify/rescore actions, and real activities, notes and tasks filtered by `leadId`.
- Conversion dialog explains the exact backend behaviour: a new customer is always created, activities/notes/tasks/documents are reassigned, the lead becomes WON, and an optional deal can be created. It prevents repeat submissions and navigates to the created customer.

Backend facts worth noting: conversion requires only `leads:write`; it never reuses an existing `customerId` link and never creates a Contact. `/pipelines/:id/stages` does not exist — stages are read from `GET /pipelines/:id`.

## Customers & Contacts (Phase D)

- Customers: paginated list with search, status/type filters, sorting; create/edit dialog; detail page with contacts, deals, communication timeline, notes, tags and relationship counts; delete confirmation.
- Contacts: paginated list with search, customer filter and sort order; create/edit dialog; detail page with customer link and activities; delete confirmation.
- Endpoints used: `/customers` (CRUD, `:id/history`), `/contacts` (CRUD), `/customers/:customerId/contacts`, `/deals?customerId=…`, `/activities?contactId=…`, `/notes?customerId=…`, plus `/tags`, `/users`, `/teams` for form options.
- Permission gating: write/delete controls and permission-restricted lookups are hidden when the caller lacks the matching backend permission.
- Known backend gap: `GET /notes` has no `contactId` filter, so contact-specific notes cannot be listed. The contact detail page states this explicitly instead of showing unrelated notes.

## Dashboard (Phase C)

`src/pages/DashboardPage.tsx` uses only real endpoints:

- `GET /analytics/dashboard` — sales totals, lead totals/by-source, monthly revenue, monthly customer acquisition
- `GET /analytics/pipelines` — deals per pipeline stage
- `GET /customers?limit=1` — total customer count from pagination `meta`
- `GET /leads`, `/deals`, `/activities` — five most recent records each
- `GET /tasks` — pending and overdue counts plus upcoming tasks

Date presets (Today / 7 days / 30 days / All time) and a custom ISO range map to the backend's `from`/`to` query parameters. Sections are gated by permissions from `/auth/profile`; denied sections show an explanatory state instead of issuing requests that would 403.

Loading skeletons, empty states, per-panel retry and a global analytics error banner are implemented. No metric is hardcoded or mocked. Live rendering was not verified here because no PostgreSQL/Redis/backend instance was available.
