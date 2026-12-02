# Phase L — Audit checklist and test matrix

## Scope and paths (confirmed)

- Backend: `C:\Users\BEST BUY COMPUTERS\OneDrive\Pictures\Desktop\web\CRM` (NestJS 11, Prisma 5, PostgreSQL, Redis, BullMQ).
- Frontend: `C:\Users\BEST BUY COMPUTERS\OneDrive\Pictures\Desktop\web\crm-frontend` (React 18, Vite 6, TanStack Query 5).
- Both directories are Git repositories and are pushed to GitHub (`hvmdan/xero-crm-backend`, `hvmdan/xero-crm-frontend`). The phase tables below are historical snapshots; see the latest phase for current results.
- Each project has a local `.env` (gitignored, never committed) alongside a committed `.env.example` template.

## Environment blockers

| Service/tool | Status | Impact |
|---|---|---|
| Docker / `docker compose` | MISSING | Cannot start PostgreSQL/Redis/worker stacks |
| `psql`, `redis-cli` | MISSING | Cannot run direct DB/Redis probes |
| Backend port 3000 | Closed | No live API/Swagger/health/Socket.IO tests |
| Redis port 6379 | Closed | No queue/worker/cache tests |
| Frontend port 5173 | Open | Browser UI smoke tests possible (unauthenticated only) |
| `.env` | Missing | Backend cannot boot with production validation |

## Static checks

| Check | Result |
|---|---|
| Frontend `npm run typecheck` | PASS |
| Frontend `npm run build` | PASS |
| Frontend `npm audit --audit-level=moderate` | PASS (0 vulnerabilities) |
| Backend `npm run build` | PASS |
| Backend `npm test -- --runInBand` | PASS (18 suites / 67 tests) |
| Backend `npx prisma validate` (with placeholder DATABASE_URL) | PASS |
| Backend `npm audit --audit-level=moderate` | FAIL — 30 advisories (12 high) |
| Prisma migration status | BLOCKED (no database) |

## Test matrix

| Area | Test | Result | Notes |
|---|---|---|---|
| Startup | PostgreSQL connectivity | BLOCKED | No Docker/CLI/server |
| Startup | Redis connectivity | BLOCKED | Port closed |
| Startup | Backend boot / Swagger / health | BLOCKED | No env/services |
| Startup | Worker boot | BLOCKED | No Redis |
| Startup | Frontend boot | PASS | Vite dev server on 5173 |
| Auth | Register/login/invalid credentials | BLOCKED | No backend |
| Auth | Refresh rotation/replay/logout/2FA | UNIT PASS only | 18 backend suites cover crypto, RBAC, guard, token flows |
| Security | Token storage in browser | PASS | No localStorage/sessionStorage token writes found |
| Security | Sensitive HTML rendering | PASS | No `dangerouslySetInnerHTML`/`innerHTML` in frontend |
| Multi-tenancy | Tenant A vs B data access | BLOCKED | Requires live DB + two tenants |
| RBAC | Backend permission enforcement | UNIT PASS | Guards/services covered by unit tests |
| CRM workflows | CRUD/conversion/Kanban/reminders | BLOCKED | No backend |
| Communications | Email/WhatsApp/WebSocket live tests | BLOCKED | No backend/provider credentials; no real sends attempted |
| Analytics/reports | Live aggregates and exports | BLOCKED | No backend |
| Files | Upload/download/MIME/security | UNIT PASS only | MIME signature tests pass |
| Frontend | Unauthenticated route protection | PASS | 38 protected routes checked in browser; all redirect to `/login` |
| Frontend | Browser console errors | PASS | No non-WebSocket console errors on unauthenticated routes |
| Frontend | Theme toggle | PASS | Verified in browser |
| Frontend | Missing module placeholders | NOT IMPLEMENTED | Workflows, Audit Logs, Custom Fields, Tags show explicit placeholders |

## Confirmed findings (before fixes)

- **P3** Frontend README header still claims Phase A/B only and placeholder modules, contradicting completed Phases C–K.
- **P2** Backend `.env.example` sets `FRONTEND_URL=http://localhost:4200`, but the documented frontend dev port is 5173; CORS and Socket.IO origin checks would reject the local frontend unless overridden.
- **P1** Backend dependency advisories (30 total, 12 high). `npm audit fix --dry-run` shows most fixes require breaking major upgrades, and the non-forcing fix would downgrade `@nestjs/common` and `@nestjs/schematics`; no safe automated fix was applied. Requires a planned dependency upgrade with full regression testing.
- **P3** No CI workflow exists in either project.
- **BLOCKED** All live workflow, tenant-isolation, tenant-B access, and provider tests require unavailable services.

## Fixes applied

- Backend `.env.example`: `FRONTEND_URL` now lists both documented local frontend origins (`5173`, `4200`) so CORS and Socket.IO origin checks accept the Vite dev server.
- Backend README: request pipeline now includes `EmailVerificationGuard`, matching `app.module.ts`.
- Frontend README: corrected stale Phase A/B status, stack versions, module coverage and verification notes.
- Added `AUDIT.md` and CI workflows for both projects (typecheck/build/tests/audit). Backend audit step is informational (`continue-on-error`) pending a planned dependency upgrade.

No application behavior code was changed; no regression tests were required for these documentation/configuration fixes.

## Final issue list

| Severity | Issue | Status |
|---|---|---|
| P1 | Backend dependency advisories (30; 12 high) incl. body-parser, multer, nodemailer, lodash, js-yaml | OPEN — no safe non-breaking fix; requires planned NestJS major upgrade |
| P2 | Local CORS/WS origin mismatch in `.env.example` | FIXED |
| P3 | Stale backend/frontend documentation | FIXED |
| P3 | No CI workflows | FIXED |
| P3 | Four navigation modules remain placeholders (Workflows, Audit Logs, Custom Fields, Tags) | OPEN — outside Phases A–K scope |
| BLOCKED | All live workflow, tenant-isolation, RBAC-over-HTTP, provider and worker tests | BLOCKED — no Docker/DB/Redis/env |

## Portfolio screenshot checklist (no fake data)

Capture after starting a disposable backend with seed data:

1. Login (light + dark), validation errors and API error toast.
2. Dashboard with real analytics cards and charts.
3. Customers list + customer detail timeline.
4. Leads list, detail score history and conversion dialog.
5. Pipeline Kanban with real stages and deal cards.
6. Tasks table + calendar month/week/day.
7. Employees, teams and role permission matrix.
8. Notifications center and unread badge.
9. Reports list and a generated export.
10. Files, API keys (one-time secret dialog), webhooks and settings.

Do not capture screenshots containing real customer data, tokens, recovery codes or secrets.

## Phase M dependency remediation update

Backend advisories reduced from **30 (12 high, 15 moderate, 3 low)** to **26 (10 high, 13 moderate, 3 low)** using verified non-forced changes only: `qs` overridden to 6.17.1, `file-type` overridden to 21.3.2, direct `multer` upgraded to 2.5.0 with the nested copy deduped via `$multer`. All 19 backend suites / 69 tests pass after each group; frontend checks remain clean. Remaining advisories require major upgrades; see `backend/audit-reports/major-upgrade-plan.md`. Live upload runtime testing is still blocked without a running backend.

## Phase N — live local integration

Services started successfully: disposable PostgreSQL 19 cluster on 127.0.0.1:55432 (trust auth, temp data dir), portable Redis 5.0.14.1 on 6379 (BullMQ warns that 6.2+ is recommended), NestJS API on 3000, BullMQ worker, Vite frontend on 5173. Health returned `ok` with DB and Redis up; Swagger returned 200.

Live results:
- Prisma migration `20260101000000_init` applied; seed succeeded after fixing dotenv loading.
- E2E: 4/4 passed. Unit: 20 suites / 72 tests passed.
- Two disposable tenants: 10/10 customer isolation checks passed; 30/30 resource-isolation checks passed across leads, tasks, activities, reports, webhooks, deals, files, API keys, settings, users and notifications.
- Multer 2.5: live PDF upload returned 201; owner download 200; tenant B download 404.
- Worker: reminder transitioned PENDING → SENT and created an in-app notification.
- Socket.IO handshake returned 101 for the authenticated browser session.
- Browser: all implemented modules rendered with real data; theme toggle works; customer creation through the UI persisted. Console clean after final rebuild.

Bugs found and fixed in Phase N: seed `.env` loading, wrong `dist` entry paths in start scripts/Dockerfile/compose, `/auth/profile` role shape, analytics ISO date validation + SQL cast, missing Webhooks navigation entry.

## Phase O — functional completion and verification

### Implemented modules (no fake/decorative actions)

All four previously-placeholder modules now call the existing NestJS endpoints through a new typed client `src/lib/api/administration.ts`:

| Module | Page | Live operations verified |
|---|---|---|
| Workflows | `src/pages/administration/WorkflowsPage.tsx` | list/search/filter, create, edit, delete, manual trigger, execution list, failed-execution retry |
| Audit logs | `src/pages/administration/AuditLogsPage.tsx` | tenant-scoped paged list, action/resource filters, client search, expandable change details |
| Custom fields | `src/pages/administration/CustomFieldsPage.tsx` | field CRUD, entity filter, active/required flags, JSON options, per-record value read/write |
| Tags | `src/pages/administration/TagsPage.tsx` | tag CRUD, search, color picker, read-only view without write permission |

Routes wired in `src/App.tsx`; write controls gated by `hasPermission('workflows:write' | 'settings:write')`.

### Backend defect fixed

`GET /api/v1/audit-logs` rejected every request with 400 because its query parameter was typed as a TypeScript intersection without validation metadata. Added `src/audit-logs/dto/audit-logs.dto.ts` (`AuditQueryDto` extends `PaginationQueryDto` with validated `action`, `entityType`, `actorId`), updated the controller, and added `audit-logs.dto.spec.ts`. Live result: unfiltered `200 / 23`, `action=CREATE` `200 / 7`, `actorId=abc` `200 / 0`. No schema or migration changes.

### Live verification (local disposable data only)

| Script / check | Result |
|---|---|
| `scripts/local-workflows-smoke.mjs` | **40/40 PASS** — lead qualify/rescore/convert, duplicate-convert rejection, contact associations, pipeline/stage CRUD + reorder, deal move/win/lose + history, department/team/user/role ops, task completion, calendar ranges |
| `scripts/local-rbac-smoke.mjs` | **20/20 PASS** — restricted user exactly `customers:read`; read allowed, writes/other resources/audit/workflows/privileged ops denied; API-key scope allowed/denied, invalid and revoked keys rejected |
| `scripts/local-files-webhooks-smoke.mjs` | **15/15 PASS** — PDF upload, owner download, anon denied, deletion + storage cleanup, MIME signature rejection, oversize 413, webhook secret not echoed on read, signed delivery to local receiver, delivery log, failure recorded as `RETRYING` with error, retry accepted |
| `scripts/local-tenant-smoke.mjs` | **10/10 PASS** — two tenants, cross-tenant read/delete 404, unauthenticated 401 |
| `scripts/local-resource-smoke.mjs` | **30/30 PASS** — resource isolation across leads/tasks/activities/reports/webhooks/deals/files/API keys/settings/users/notifications |

The tenant script was hardened to retry the throttled `/auth/register` endpoint (5/min/IP) so repeated verification runs stay reliable; this does not weaken any app guard.

### Regression suite (after all changes)

| Check | Result |
|---|---|
| Backend `npm run build` | PASS |
| Backend `npm test -- --runInBand` | PASS — **21 suites / 74 tests** |
| Backend `npm run test:e2e` (`RUN_E2E=true`, live `DATABASE_URL`) | PASS — **4/4** |
| Backend `npx prisma validate` | PASS |
| Backend `npm audit --audit-level=moderate` | FAIL — 26 advisories (3 low, 13 moderate, 10 high); majors deferred per `major-upgrade-plan.md`; no `npm audit fix --force` |
| Frontend `npm run typecheck` | PASS |
| Frontend `npm run build` | PASS |
| Frontend `npm audit --audit-level=moderate` | PASS — 0 vulnerabilities |

### Browser verification

All 19 implemented routes rendered live tenant data with no placeholder text; no non-WebSocket console errors. Workflow create dialog and its select options render correctly; theme toggle switched `document.documentElement.dark` from true → false. Desktop screenshot captured. Tablet/mobile viewport resizing is **BLOCKED** by the browser tool (no viewport control); responsive classes are present in source but were not visually verified at those widths.

### Infrastructure notes

The API background process and the local Postgres cluster were terminated by harness timeouts during the run. Postgres restarted cleanly via automatic WAL redo with all Phase N data intact; no initdb, seed or migration was re-run against existing data. The API was restarted and health returned `ok` with DB and Redis up. Temporary log artifacts created during restart were removed.

## Phase P — stabilization, QA and release preparation

### Git baseline

Separate local repositories initialized in both directories (no remotes, no push). Staged files were reviewed before commit; `.env`, `node_modules`, `dist`, logs, uploaded files and generated TS artifacts are ignored. A credential scan found no real secrets — only documented placeholders and disposable demo defaults in the seed/test tooling.

| Repo | Initial commit | Files |
|---|---|---|
| Backend | `bb2b7f9` | 197 files, 32,480 insertions |
| Frontend | `987f34d` | 127 files, 22,438 insertions |

### Phase O module live operations — 51/51 PASS

`scripts/local-phase-p-modules.mjs` executed against the live API with two disposable tenants and a restricted user. Workflows: list/filter, create, edit, activate, deactivate, manual trigger (SUCCESS), execution history, genuine FAILED execution, retry rejection for non-failed, retry accepted for failed, delete. Audit logs: pagination (page 1 vs 2), action/resource/actor filters, expandable details, 403 for restricted user, tenant isolation. Custom fields: create/edit/delete, invalid type 400, non-array options 400, values read/write/persisted, foreign field 400, missing required value 400, tenant isolation. Tags: create/edit with color, search hit and empty state, tenant isolation, assignment to customer, removal, delete.

### Defects found and fixed in Phase P

| Defect | Fix |
|---|---|
| `FieldValueDto.value` had no validator, so global whitelist rejected every value write with 400 | Added `@IsDefined()`; new spec covers scalar/object/missing values |
| Required custom-field enforcement only inspected submitted fields, so omitting a required value was never rejected | Query all active required fields for the entity and compare against submitted IDs |
| `GET /tags` ignored `search`, making the UI search decorative | Apply case-insensitive `name contains` filter to both findMany and count |
| Tall dialogs were clipped on short viewports | Shared `DialogContent` now has `max-h-[90vh] overflow-y-auto`; full-height mobile nav exempted |
| Light-theme muted text contrast 4.48:1 and sidebar avatar 2.89:1 | Darkened `--muted-foreground`; sidebar avatar uses `text-slate-100` — Lighthouse accessibility 0.96 → **1.00** |
| No React error boundary | Added `ErrorBoundary` around the app with a recoverable fallback |
| All pages statically imported (373 kB app chunk / 80 kB gzip) | Route-level `React.lazy` + `Suspense`; initial app chunk now 55 kB / 16 kB gzip, page chunks 3–18 kB |

Regression specs added for the DTO fixes (2 suites / 6 tests). All 20 routes re-verified after lazy loading with a clean console.

### Responsive and accessibility

- Exact 375×812, 768×1024 and 1440×900 viewport emulation is **BLOCKED**: the browser tool exposes no viewport/CDP control (review pane is a fixed 486×670 window). Mobile-mode CSS (<640px) was exercised at 486px.
- All 20 routes: no document-level horizontal overflow; tables are intentionally wider but contained in `overflow-x-auto` wrappers; desktop sidebar hidden and "Open navigation" menu present.
- Dialogs checked at mobile width: workflow/customer/api-key/webhook dialogs fit; custom-field dialog was clipped before the shared fix and now fits and scrolls; mobile nav remains full height with 29 links.
- Lighthouse: accessibility 1.00, best practices 1.00, SEO 0.80. Login form: all buttons named, all fields labelled, Tab produces a visible focus ring.

### Dependency advisories and staged remediation

Fresh audit after overrides: **22 advisories (3 low, 14 moderate, 5 high)**, down from 26 (3 low, 13 moderate, 10 high). Applied verified non-breaking overrides: `body-parser` 1.20.9 (patch in 1.x, Express 4-compatible), `js-yaml` 4.3.2 (4.x), `lodash` 4.18.1 (4.x) — each confirmed installed, with audits and full regression re-run afterwards. Remaining high issues require coordinated major upgrades (NestJS 12 / CLI 12, Nodemailer 10, webpack/glob/picomatch/tmp toolchain); no forced fix was run.

### Reliability findings

Query defaults (`staleTime: 30s`, `retry: 1`, no refetch-on-focus) and cache invalidation after mutations are appropriate; only deliberate polling remains (unread badge 30s, notifications 60s, workflow executions 10s, report generation conditional). Socket.IO uses websocket+polling with 5 reconnection attempts. Worker registers failed/error handlers and graceful SIGTERM/SIGINT shutdown; automatic BullMQ retry/backoff is intentionally not enabled because side-effecting jobs (email/webhook/WhatsApp) are not idempotent.

### Local setup

`LOCAL_SETUP.md` rewritten with placeholders only: prerequisites, Docker and native paths, `npm ci`, env templates, migrations/seed, API + worker + frontend startup, full test/smoke commands, and the 429 retry note.

### Final regression

Backend: build PASS; 23 suites / 80 tests PASS; Prisma validate PASS; E2E 4/4 PASS; audit FAIL (22 advisories, 5 high — deferred majors). Frontend: typecheck PASS; build PASS; audit PASS (0 vulnerabilities). Live: Phase P modules 51/51, workflow 40/40, RBAC 20/20, files/webhooks 15/15, tenant 10/10, resource 30/30 — 166 live checks total. Services healthy at final check.

## Verdicts

- **Build-ready:** YES — both projects typecheck/build; backend 23 suites / 80 tests, 4/4 E2E and Prisma validation pass; frontend audit clean.
- **Demo-ready:** YES for local disposable data — all modules functional, 166 live checks pass, accessibility 1.00. Exact tablet/mobile viewport sizes remain unverified due to tool limitations.
- **Production-ready:** NO — 5 high-severity advisories remain pending coordinated major upgrades, 2FA device flow and real external providers untested, no deployment/backup drill. Git history now exists locally but no remote or release pipeline.

## Phase R — hardening, defect fixes and verification

Baselines before this phase: backend `e54a1a1`, frontend `f411246`, both clean. All work stayed on disposable local infrastructure (PostgreSQL `55432`, Redis `6379`, API `3000`, Vite `5173`). No production resources, remotes, publishing or deployment were used. These verdicts supersede the Phase P verdicts above.

### Confirmed defects fixed (with regression coverage)

| Area | Defect | Fix / evidence |
|---|---|---|
| Custom fields | Only some value types were validated server-side | Per-type validation for all 11 types, option/default normalization, required-on-partial-update, duplicate-field and entity-move rejection, safe JSON-null clearing; 63 custom-field unit tests plus 44 live value checks |
| Auth | Suspended tenants could still use existing sessions, refresh tokens and API keys | Tenant status `TRIAL`/`ACTIVE` enforced in login, refresh, JWT strategy, API-key guard and socket handshake; live checks confirm 401 on all paths and socket rejection/revalidation |
| Auth | Failed TOTP/recovery attempts did not count toward lockout; `2fa/enable` could overwrite an enabled secret | Shared lockout bookkeeping, enabled-secret guard; live 5-failure lockout matrix passes |
| Notifications | `sendToUser` emitted to the tenant room union, leaking private notifications | Private room `tenant:{tid}:user:{uid}`; live two-socket test shows target receives 1 event, same-tenant admin receives 0 |
| Files | Unsafe header characters in download filenames; blob orphaned on metadata failure; blob deleted before metadata | RFC 5987 `Content-Disposition`, metadata-first deletion, blob cleanup on failure |
| Webhooks | Non-HTTP/credential URLs, empty event lists, inactive/stale deliveries, retry budget inheritance, inbound signature from only one secret | DTO validation, inactive/stale guards, retry reset, any-active-subscription signature acceptance; delivery/security specs added |
| Frontend | Recharts pie sectors were keyboard-focusable with no accessible name | `rootTabIndex={-1}` on both pie charts; CDP a11y check 0 unnamed focusables |
| Frontend | Dialogs were positioned half off-screen: `fade-in` animation overrode the centering transform | Animation is opacity-only; dialog fits viewport at 375/768/1440 |
| Frontend | Icon-only Reports/Custom-field actions had no accessible name | Explicit `aria-label`s |
| Frontend | Login page lacked `main`, password toggle was 16×16, dark primary contrast 4.04:1, no valid robots.txt | `main` landmark, 24×24 toggle, dark primary lightness 69% (4.94:1), valid `public/robots.txt` |

### Dependency advisories

Baseline was 22 advisories (3 low, 14 moderate, 5 high). Verified compatible upgrades/overrides: Nodemailer `10.6.1`, `glob` `14.0.6`, `picomatch` `4.0.4`, `tmp` `0.2.7`, `ajv` `8.18.0`, `uuid` `11.1.1`, `webpack` `5.113.0`, retaining the Phase P `body-parser`/`js-yaml`/`lodash` overrides. Fresh audit: **6 advisories, all moderate, 0 high / 0 low / 0 critical**. Each remaining item requires the NestJS 10→12 major (core, platform-express, platform-socket.io, swagger, testing, websockets, CLI); no `audit fix --force` or unsupported downgrade was used.

### Verification evidence

| Check | Result |
|---|---|
| Backend build + `tsc --noEmit` | PASS |
| Backend unit suite | 29 suites / 156 tests PASS (baseline 23 / 80) |
| Backend E2E (`RUN_E2E=true`, local DB) | 4/4 PASS |
| Live Phase R security/integration smoke | 95/95 PASS (`scripts/local-phase-r-security.mjs`) |
| Existing live smokes | Tenant 10, resource 30, workflow 40, RBAC 20, Phase P 51, files/webhooks 15 — all PASS (166 checks) |
| Frontend typecheck + build | PASS |
| CDP responsive/accessibility matrix | 130/130 PASS — 375×812, 768×1024, 1440×900 × 8 pages; no horizontal overflow, unnamed focusables, images without alt, positive tabindex or visible overflow; dialogs fit and close |
| Lighthouse on login page | Accessibility 1.00, Best Practices 1.00, SEO 1.00 |
| Backup/restore drill | 13/13 PASS — `pg_dump -Fc` + `pg_restore` into a new disposable DB, 9 table counts identical, restore DB dropped |
| Browser console | No errors in the responsive run |

Total live checks this phase: **261 backend/API + 130 browser + 13 backup/restore = 404**.

### Remaining limitations (honest)

- Docker CLI is unavailable: Compose startup verification remains blocked; native PostgreSQL/Redis were used instead.
- Real external email/WhatsApp delivery was not exercised: no disposable provider credentials. Email was verified through the configured `json` transport; WhatsApp was verified only up to explicit unconfigured-provider failure handling.
- Redis 5 emits a BullMQ version recommendation warning; queues still worked throughout.
- The 6 moderate NestJS framework advisories are deferred because remediation requires a coordinated major upgrade beyond this hardening phase.

### Verdicts after Phase R

- **Build-ready:** YES — both projects typecheck/build; 156 unit tests, 4/4 E2E, Prisma validation and all live suites pass.
- **Demo-ready:** YES for local disposable data — 404 live/browser checks pass, including exact viewport emulation and backup/restore.
- **Production-ready:** NO — 6 moderate framework advisories remain, real external providers and Docker deployment are unverified, and no release pipeline exists.

## Phase S — compatibility and deployment reliability

Baselines preserved: backend `5598566`, frontend `bc519ac`, both clean at phase start. All work used disposable local infrastructure; no production service, remote, push, publish or deployment was used. This section supersedes the Phase R verdicts.

### 1. NestJS assessment and migration decision

The six moderate advisories all trace to one root cause: **CVE-2026-35515 / GHSA-36xv-jgw5-4q75**, SSE event injection in `@nestjs/core <= 11.1.17` (unescaped `\r`/`\n` in `SseStream._transform()` for `type`/`id`). The other five reports (`platform-express`, `platform-socket.io`, `websockets`, `testing`, `swagger`) are propagation through that dependency, not separate flaws. This CRM does not generate SSE messages, so exploitability is low, but the patch is available.

**Decision: upgrade to the patched NestJS 11 line, not NestJS 12.** Applied: `@nestjs/common/core/platform-express/platform-socket.io/websockets/testing` `11.1.18`, `@nestjs/swagger` `11.4.8`, `@nestjs/config` `4.0.2`, `@nestjs/jwt` `11.0.2`, `@nestjs/passport` `11.0.5`. Unchanged: `@nestjs/throttler` `6.5.0` (peer supports 11), `@nestjs/cli` `10.4.9`, Prisma `5.22.0`.

Why this is safe: the upgrade was first applied in an isolated worktree from the stable commit. `npm install` reported **0 vulnerabilities**, build passed, 29 suites / 156 tests passed, E2E 4/4 passed, and all seven live smoke suites (261 checks) passed against a worktree API on port 3001 with Redis DB 1. Only then was it applied to the main tree, where build, 34 suites / 173 tests, E2E 4/4, all 261 live checks, static config checks and frontend checks passed again.

NestJS 12 migration plan (prepared, deliberately not executed):
1. Move every `@nestjs/*` package to 12 together (`nest upgrade --dry-run` first); package `12.x` releases are ESM-only, consumed from CommonJS via `require(esm)`.
2. Raise the runtime floor to Node 20.19+/22.12+; keep Jest on Node 24.9+ or migrate to Vitest.
3. Upgrade TypeScript to 6, CLI 12 and schematics 12; replace webpack CLI options with `--builder rspack` when needed.
4. Migrate `@nestjs/config` validation from Joi-specific options to Standard Schema (Joi 18+ or Zod), moving library settings under `validationOptions.libraryOptions`.
5. Review lifecycle-hook ordering, re-declared `@Optional()` constructors, refined pipe/`ArgumentMetadata` generics, and opt-in route-conflict diagnostics. Terminus health indicators, GraphQL/NATS changes do not apply (not used).
6. Re-run the full unit/E2E/live/frontend/browser matrix before and after; do not force packages to 12 to obtain a clean audit.

The 12 major is deferred because it requires a coordinated toolchain upgrade with no production-equivalent verification here; the security advisory is already resolved by 11.1.18.

### 2. Redis and BullMQ

Installed BullMQ is `5.81.6`; BullMQ documentation requires **Redis 6.2 or newer**. The local disposable server remains Redis `5.0.14.1` and prints BullMQ's recommendation warning. A Redis 7.2.5 provisioning attempt with `redis-memory-server` did not produce a usable server in this environment (no output from the background install/start), so Redis 6.2+ compatibility is **not verified locally**; this is a limitation, not a pass.

Verified on Redis 5 (disposable data only): queued email JSON transport reached `SENT` with a provider message id; reports CSV/XLSX/PDF reached `COMPLETED` and downloaded with safe attachment headers; webhook active delivery, inactive-skip, failure/`RETRYING`, manual retry and signature checks passed; workflows manual success, genuine failure and retry passed; scheduled reminders reached `SENT` and produced an in-app notification. Default retry policy remains 5 attempts with exponential 5 s backoff. A unit regression now proves that a failed **manual retry enqueue** marks the delivery `FAILED` instead of leaving it stuck `PENDING`.

### 3. Docker verification

Docker CLI is **absent** (`Get-Command docker` found nothing; standard Docker Desktop paths absent), so no container was started and no Docker healthcheck was executed. Static Compose verification (`scripts/phase-s-config-check.mjs`) is **22/22 PASS**. Confirmed defects fixed in `docker-compose.yml`:

- `DATABASE_URL` for `migrate`, `app` and `worker` is now derived from `DB_*` with host `postgres`, instead of inheriting `.env`'s host-local `localhost` value.
- `MAIL_HOST` is explicitly `mailhog` in API/worker instead of the container's own localhost.
- Redis healthcheck authenticates with `REDISCLI_AUTH` when `REDIS_PASSWORD` is set.
- The worker inherits an HTTP healthcheck it cannot pass; it is now explicitly disabled.
- `migrate` is no longer behind the `deploy` profile and `app`/`worker` wait for `service_completed_successfully`.
- API healthcheck regained its 40 s `start_period`.

Remaining Docker gaps: no frontend service/Compose file exists (Vite is started separately); MailHog remains behind the `dev` profile and must be started explicitly for SMTP checks; Redis startup permits an empty password; Compose interpolation of special characters in `DB_PASSWORD` is not handled. Exact verification commands are in `LOCAL_SETUP.md`. **Docker deployment is not verified.**

### 4. External integrations

No disposable SMTP, Meta or third-party provider credentials were available, so real delivery/receipt was not exercised. Email was verified through `MAIL_DRIVER=json`; WhatsApp through its explicit "not configured" failure path; webhooks against local HTTP listeners and signed inbound requests. New reliability fixes: SMTP transport has 10 s connection/greeting and 30 s socket timeouts; Graph API calls use a 15 s `AbortSignal.timeout`; manual webhook retry failures are persisted. Remaining documented gaps: webhook signing secrets are stored in plaintext at rest; inbound webhooks have no timestamp/nonce replay protection; outbound webhook URLs permit internal addresses and redirects (SSRF risk); WhatsApp sending uses global env credentials rather than per-tenant encrypted integration credentials; Meta inbound duplicate delivery is not deduplicated. These were not changed in this compatibility phase to avoid redesign.

### 5. Production configuration findings

Fixed: case-insensitive `NODE_ENV` production gate (a mixed-case value previously disabled all checks and enabled dev secret fallbacks); `.env.example` placeholder secrets and `change-me`/`replace-with` patterns are rejected; `ENCRYPTION_KEY` placeholders rejected; numeric settings (`PORT`, `BCRYPT_ROUNDS`, Redis port/DB, throttle TTL/limit, mail port, file size, worker concurrency) must be valid integers; unsupported `STORAGE_DRIVER` and `MAIL_DRIVER` values fail fast instead of being silently ignored; CORS origins are trimmed identically for HTTP and WebSocket; `/api/v1/health` now returns **503** when DB or Redis is down; API registers idempotent SIGTERM/SIGINT shutdown (the worker already did); seed output no longer prints the admin password; the example cron no longer hardcodes a development DB password.

Remaining risks: throttling uses in-memory storage and there is no `trust proxy` setting, so horizontal scaling/reverse proxies need configuration; Redis remains optional at boot by design (now surfaced by health 503); Prisma constraint column names appear in production 409 responses; storage path and backup settings are not production-validated.

### 6. Regression evidence

| Check | Phase R | Phase S |
|---|---|---|
| Dependency audit | 6 moderate | **0 advisories** |
| Backend unit | 29 suites / 156 tests | **34 suites / 173 tests** |
| Backend E2E | 4/4 | **4/4** |
| Live smokes | 261 checks | **261 checks** |
| Queue/reliability (`local-phase-s-queue.mjs`) | n/a | **5/5** (live SIGTERM skipped on Windows) |
| Static Compose/config (`phase-s-config-check.mjs`) | n/a | **22/22** |
| Frontend typecheck / build / audit | PASS / PASS / 0 | **PASS / PASS / 0** |
| Browser responsive/a11y (unchanged frontend) | 130/130, Lighthouse 1.00 | not re-run (no frontend source changes) |

`npx prisma generate` on the main tree was blocked by a OneDrive file lock on the engine DLL (`EPERM`), but the existing generated client is valid: Prisma validate/build/unit/E2E/live tests all pass. The same generation succeeded in the non-OneDrive worktree.

### 7. Exact files changed

Backend: `package.json`, `package-lock.json`, `docker-compose.yml`, `prisma/seed.ts`, `scripts/backup.cron`, `src/main.ts`, `src/worker.ts`, `src/config/configuration.ts`, `src/config/configuration.spec.ts`, `src/config/env.validation.ts`, `src/config/env.validation.spec.ts`, `src/health/health.controller.ts`, `src/health/health.controller.spec.ts`, `src/notifications/notifications.gateway.ts`, `src/common/utils/origins.ts`, `src/common/utils/origins.spec.ts`, `src/common/utils/shutdown.ts`, `src/common/utils/shutdown.spec.ts`, `src/email/email.service.ts`, `src/email/email.security.spec.ts`, `src/webhooks/webhooks.service.ts`, `src/webhooks/webhooks.delivery.spec.ts`, `src/whatsapp/whatsapp.service.ts`, `src/whatsapp/whatsapp.service.spec.ts`, `scripts/phase-s-config-check.mjs`, `scripts/local-phase-s-queue.mjs`, `LOCAL_SETUP.md`. Frontend: `AUDIT.md` only.

### 8. Verdicts after Phase S

- **Build-ready:** YES — clean audit, both projects build, 173 unit tests, E2E and all live/static checks pass.
- **Demo-ready:** YES for local disposable data — 261 live checks plus 5 queue/reliability and 22 static config checks pass.
- **Production-ready:** NO — Docker runtime and Redis 6.2+ are unverified, real external providers are untested, several security hardening items remain open, and there is no deployment pipeline or production-equivalent validation.

## Phase T — security closure and core CRM gap assessment

Stable checkpoints preserved: backend `5598566` → `d8ac4ba`, frontend `bc519ac` → `bbd6609`. Both were clean at the start of Phase T. Only disposable local data was used; no production service, remote, push, publish or deploy was involved.

### A. Security

| Vulnerability investigated | Result |
|---|---|
| Webhook secrets in plaintext at rest | **Fixed**: secrets are now AES-256-GCM sealed (`enc:v1:` envelope); plaintext returned once on create; legacy plaintext rows still verify. No schema migration needed. |
| Inbound webhook replay | **Fixed (opt-in)**: `x-webhook-id` + `x-webhook-timestamp` both required when used, five-minute window, Redis `SET NX EX 300` dedupe per tenant/event/id, and the signature covers `<timestamp>.<id>.<raw body>`. Legacy body-only senders still work. |
| Webhook SSRF | **Fixed**: URL validation rejects private/loopback/link-local/reserved IP literals and hostnames resolving there (unless `WEBHOOK_ALLOW_PRIVATE_HOSTS=true` for local smoke tests); delivery resolves DNS at connect time, pins a validated address, uses a 10 s timeout and never follows redirects. Full protection requires no new dependency. |
| Redirect handling | **Fixed**: 3xx responses are treated as delivery failures. |
| Webhook signature / tenant isolation | Verified: HMAC-SHA256 with constant-time compare, raw body preserved, secrets loaded only from the caller's tenant, tenant-scoped delivery lookups. CORS now allows the replay/signature headers. |
| Duplicate delivery / retry race | Partially mitigated by stale-job guards, retry budget reset and enqueue-failure persistence. A general idempotency key for domain events and an in-flight retry token remain **open** (not a confirmed exploit). |
| WhatsApp tenant credentials | **Fixed**: outbound send prefers the tenant's active, encrypted `WHATSAPP_CLOUD` integration credentials with a global-env fallback; credentials are never logged or returned. Cross-tenant use is prevented by the tenant-scoped lookup. |
| WhatsApp tenant webhook verification | **Fixed**: signature acceptance now includes the resolved tenant's own app secret, with the global secret retained for single-tenant deployments. |
| WhatsApp manual status endpoint | **Fixed**: `providerMessageId` is optional, so status-only reconciliation no longer fails validation. |
| In-memory throttling / multi-instance | **Fixed**: `THROTTLE_STORAGE=redis` uses shared Redis counters and fails closed (503) when the store is unavailable; memory remains the explicit default. |
| Trust proxy | **Fixed**: `TRUST_PROXY` is explicit (default `false`); `true` maps to one hop, otherwise a hop count or proxy/CIDR list. No blind trust. |
| Redis optional at boot | Retained as an explicit design; health now adds a `/health/live` liveness route and a readiness route that returns 503. Queue-dependent failures are persisted. |
| Session/API-key revocation | Session and API-key checks verified; logout revocation now runs in one `$transaction`; API-key revocation is tenant-scoped. |
| API-key privilege escalation | **Fixed**: requested scopes are bounded by the actor's own permissions; `*:*`/`*` requires an ADMIN role. |
| Prisma constraint leakage | **Fixed**: P2002 returns a generic message; column names are never sent to clients. |
| File/blob consistency | Metadata-first deletion retained; orphaned blob deletion failures are now logged. |
| Backup credential handling | **Fixed**: `backup.sh`/`restore.sh` now URL-decode the DB password. |
| Graceful shutdown | API SIGTERM/SIGINT handler retained; close errors are now logged. Live SIGTERM assertion remains environment-limited on Windows (unit/static coverage exists). |

Dependency audit before and after Phase T: **0 advisories** for both repositories (no dependency changes were needed).

### B. Core CRM assessment (20 modules)

| # | Module | Classification | Evidence / material limitation |
|---|---|---|---|
| 1 | Authentication & users | COMPLETE | Real JWT/refresh rotation, sessions, bcrypt, 2FA, recovery codes, user CRUD and RBAC; tokens are memory-only so reload requires re-login. |
| 2 | Organizations & tenants | PARTIAL | Tenant is auto-created at registration; only a raw JSON settings blob exists, with no consumer or editable name/plan. |
| 3 | Employees, teams, departments | COMPLETE | Full CRUD, assignments and last-admin protections; `managerId` is unused (optional). |
| 4 | Roles & permissions | COMPLETE | Canonical catalogue, seeded roles, global guard, privilege-escalation defenses. |
| 5 | Customers & contacts | COMPLETE | CRUD, filters, tags, assignment and a real combined communication timeline. |
| 6 | Leads & conversion | COMPLETE | Scoring, qualify/disqualify and an atomic convert transaction; converting an already-converted lead can duplicate a customer (warned in UI). |
| 7 | Deals & pipelines | COMPLETE | Stage CRUD/reorder, moves with history, win/lose and Kanban. |
| 8 | Tasks & activities | COMPLETE | CRUD, completion, BullMQ reminders and real timelines. |
| 9 | Calendar | PARTIAL | Real month/week/day grid derived from task due dates and activity timestamps; no first-class events, times or attendees. |
| 10 | Notifications | COMPLETE | CRUD, unread cache, preferences API and validated realtime delivery; PUSH fails without a provider and preferences have no dedicated UI. |
| 11 | Email | PARTIAL | Real queue/templates/status; this phase linked sent mail to customers for history. Local provider is JSON transport and real SMTP delivery is untested. |
| 12 | WhatsApp | PARTIAL | Real Graph send, signed inbound and history; this phase added tenant credentials and fixed status reconciliation. Real Meta delivery remains untested. |
| 13 | Files & attachments | COMPLETE | Validated upload, tenant-scoped storage, download and consistent deletion. |
| 14 | Integrations & webhooks | PARTIAL | Webhook signing, encryption, replay and SSRF protections are real; other provider integrations are a credential vault without adapters. |
| 15 | Workflows & automation | COMPLETE | Triggers, conditions, schedules, queued executions, six action types and retries. Event bus is in-process only. |
| 16 | Custom fields & tags | PARTIAL | Backend validation is robust; values are only editable in an admin dialog requiring a pasted record ID, not in record forms. |
| 17 | Analytics & reports | COMPLETE | Real parameterized SQL aggregations, caching and CSV/XLSX/PDF generation. |
| 18 | Audit logs | COMPLETE | Tenant-scoped, permission-restricted, filterable append-only log; a few events (tags, email enqueue) are unaudited. |
| 19 | Organization settings | PARTIAL | Users/roles/teams are real; tenant settings are inert JSON and record visibility is tenant-wide rather than team-scoped. |
| 20 | API keys & security settings | PARTIAL | Hashed scoped keys, 2FA and sessions are real; scopes are now bounded by actor permissions. Only four external endpoints and no rotation UI. |

### C. Essential functionality gaps

| Gap | Why it matters | Evidence | Essential? | Recommendation |
|---|---|---|---|---|
| Email linked to customer history | Follow-ups must be visible on the customer record | Email DTO had no `customerId`; timeline queried `metadata.customerId` | **Essential** — fixed | Added validated `customerId`, tenant check and UI selector |
| API keys could exceed creator permissions | Non-admin with `api-keys:write` could mint `*:*` | No scope validation in `createApiKey` | **Essential security** — fixed | Validate scopes against actor permissions |
| Tenant-wide record visibility | "Controlling team access" implies record-level scoping | Customer/lead/deal services accept only tenantId + filters | Essential for multi-team businesses; **not implemented** | Add optional owner/team visibility policy in a dedicated phase; do not silently change existing queries |
| Custom fields in record forms | Defined fields are unusable during normal data entry | Only admin "Manage values" dialog calls setValues | Essential for deployments that use custom fields; **recommended next** | Wire existing `customFieldsApi` into customer/contact/lead/deal forms; no new models |
| Tenant profile/settings | SMBs need to manage their own organization details | Settings JSON has no consumer; name/plan/status read-only | Optional for core CRM workflows | Structured tenant profile with real consumers later |
| Standalone calendar events | Meetings with attendees are not core CRM records | No event model; derived from tasks/activities | Optional | Add first-class events only if scheduling demand is confirmed |

AI features, marketing automation, accounting, payroll, inventory, ERP and complex workflow builders were explicitly **not** recommended.

### D. Code changes

Backend: `src/webhooks/webhooks.service.ts`, `webhook-secret.ts`, `webhook-secret.spec.ts`, `webhooks.security.spec.ts`, `webhooks.delivery.spec.ts`, `dto/webhooks.dto.ts`, `dto/webhook-url.validator.ts`, `dto/webhook-url.validator.spec.ts`, `src/common/utils/network.ts`, `network.spec.ts`, `src/common/utils/shutdown.ts`, `src/common/throttler/redis-throttler.storage.ts`, `redis-throttler.storage.spec.ts`, `src/redis/redis.module.ts`, `src/app.module.ts`, `src/main.ts`, `src/config/configuration.ts`, `src/config/env.validation.ts`, `src/config/configuration.spec.ts`, `src/config/env.validation.spec.ts`, `src/whatsapp/whatsapp.service.ts`, `whatsapp.service.spec.ts`, `whatsapp.controller.ts`, `dto/whatsapp.dto.ts`, `dto/whatsapp.dto.spec.ts`, `src/email/email.service.ts`, `email.security.spec.ts`, `dto/email.dto.ts`, `src/integrations/integrations.service.ts`, `api-keys.security.spec.ts`, `src/auth/auth.service.ts`, `auth.security.spec.ts`, `src/common/filters/all-exceptions.filter.ts`, `all-exceptions.filter.spec.ts`, `src/health/health.controller.ts`, `health.controller.spec.ts`, `src/files/storage.provider.ts`, `scripts/backup.sh`, `scripts/restore.sh`, `.env.example`, `LOCAL_SETUP.md`. Frontend: `src/pages/communications/EmailPage.tsx`, `src/lib/api/communications.ts`. No database migrations, new dependencies or breaking API changes were introduced.

### E. Verification

Backend unit: **40 suites / 222 tests PASS** (Phase S baseline 34 / 173). E2E: **4/4**. Live API/smoke checks: tenant 10, resource 30, workflow 40, RBAC 20, files/webhooks 15, Phase P modules 51, Phase R security 95, Phase S queue 5, Phase T live security 13 — **279 live checks PASS**. Phase T live smoke verified webhook secret sealing, sealed inbound signatures, replay dedupe, strict-API rejection of a loopback webhook destination, email linked into customer history, WhatsApp status reconciliation and the strict-API startup. WhatsApp tenant credential isolation is verified by a two-tenant unit regression (each tenant sends with its own decrypted token/number). Static config checks **22/22**. Frontend typecheck and production build PASS; backend and frontend audits both **0 advisories**.

One earlier combined run showed the Phase S queue script failing after many consecutive login-heavy smokes; an isolated rerun passed 5/5 and the final sequential run passed 5/5 with retry windows extended to cover the documented 60-second auth throttle. It was not treated as a pass on the failed run.

### F. Verdict

1. **Functionally complete for SMB scope?** Mostly yes — core customer-to-deal workflows are real and working; three material limitations remain (record-level visibility, custom-field data entry, tenant profile).
2. **Essential still missing?** Team-scoped record visibility and in-form custom-field entry are the two essential gaps; both require dedicated phases, not feature-count expansion.
3. **Never add:** AI, marketing automation, accounting/payroll, inventory, ERP, complex builder UIs or extra dashboards.
4. **Maintainable?** Yes — existing module boundaries, DTO validation, permissions and Prisma transactions were preserved.
5. **Blocks production readiness:** Docker runtime, Redis 6.2+, real SMTP/Meta providers, replay-header adoption by senders, and the visibility/custom-field gaps.
6. **Phase U focus:** record-level visibility policy, custom-field forms, real provider verification with disposable accounts, Redis 6.2+/Docker runtime validation, and an operational backup schedule.

## Phase U — essential CRM completion

Stable checkpoints preserved: backend `d8ac4ba` → `532c32b`, frontend `bbd6609` → `e36188d`. Both were clean at the start of Phase U. Only disposable local data was used; no remote, push, publish or deployment was performed.

### 1. Visibility policy and architecture

- **Default `ALL`** — if `Tenant.settings.recordVisibility` is absent, null or malformed, behavior is exactly the previous tenant-wide access. No silent behavior change and no migration required.
- **Opt-in `TEAM`** — row predicate: `ownerId = user.id` OR `teamId IN user.teamIds` OR (`ownerId IS NULL AND teamId IS NULL`). Administrators bypass all restrictions via the existing `isAdministrator(roles)` helper, so no duplicate permission system was introduced.
- **Team membership** comes from the existing `TeamMember` table, resolved on every request in `JwtStrategy.validate()`; no JWT payload change and settings changes take effect immediately.
- **Related resources** (contacts, activities, notes, tasks, files, WhatsApp messages) inherit visibility through their Customer/Lead/Deal relation filters, with author/assignee/uploader fallback for unparented rows.
- **Reports** carry a server-controlled visibility snapshot in the existing `filters` JSON. `fetchData` merges it into deal/lead/customer/task queries, and report metadata/download/update/remove are scoped to the generator or an admin.
- **Workflow executions** are scoped to `payload.actorId` in TEAM mode; scheduled/system-triggered workflows remain explicit system bypasses.
- **Settings UI** adds an admin-only visibility selector; non-admins with `settings:write` receive 403 if they attempt to patch `recordVisibility`.

Implementation is one pure helper (`src/common/visibility/visibility.util.ts`) plus optional user parameters on existing services. No new database models, columns, dependencies or permissions were added.

### 2. Modules affected

Backend: `auth/jwt.strategy.ts`, `common/decorators/current-user.decorator.ts`, `common/visibility/*`, customers, leads, deals, contacts, activities, notes, tasks, files, custom-fields settings, whatsapp, reports and workflows services/controllers. Frontend: shared `FormField` select, OrganizationSettingsPage, and the five record dialogs.

### 3. Database changes and migration

None. `Tenant.settings` (existing JSON column) stores `{ "recordVisibility": { "mode": "ALL" | "TEAM" } }`. `npx prisma migrate status` reports: one migration found, **database schema is up to date**. No migration was generated or run.

### 4. Custom-field form coverage

All five backend-supported entities are wired through a shared hook/renderer: CUSTOMER, LEAD, DEAL, CONTACT and TASK. All 11 field types render correct controls; definitions are filtered to active only; stored values load on edit; defaults prefill; required fields are validated client-side and again by the existing server normalization; saves happen after record create/update with the returned entityId. Empty optional values are sent as defined empty strings/arrays so the server can normalize them to JSON null without failing `@IsDefined()`.

Browser verification: required empty submit was blocked with an inline error; a valid submit created a customer and issued one `POST /custom-fields/values` with status 201; the field was then cleaned up.

### 5. Verification

- Backend unit: **42 suites / 231 tests PASS** (Phase T baseline 40 / 222).
- E2E: **4/4 PASS**.
- Live API checks: **317 PASS** — tenant 10, resource 30, workflow 40, RBAC 20, files/webhooks 15, Phase P 51, Phase R 95, Phase S queue 5, Phase T security 13, Phase U visibility 16, Phase U custom fields 22.
- Static Compose/config checks **22/22 PASS**.
- Frontend typecheck and production build PASS; backend and frontend audits **0 advisories**.
- Tenant isolation remains enforced: previous cross-tenant tests still pass.
- Permission regressions: non-admin visibility change returns 403; restricted record returns 404; admin retains full access; default ALL restores tenant-wide access.
- Infrastructure: PostgreSQL 19 native disposable cluster started and migrations current; API, worker and Vite started and healthy; Docker CLI absent and Redis remains 5.0.14.1 while BullMQ requires 6.2+. Real SMTP/Meta delivery remains untested.

### 6. Remaining limitations

- API keys, scheduled workflows, queue workers and webhook handlers are explicit system actors with full tenant-scoped access; they are not bound to an employee's visibility.
- Analytics aggregations remain tenant-wide rather than per-user; they are aggregates, not record reads.
- Some related-resource creation paths validate parent IDs without the user context; read/list and core mutation paths are enforced. Binding every creation path is a follow-up hardening task.
- The admin custom-field "Manage values" dialog still uses plain string inputs; the new shared renderer can replace it later.
- Real provider delivery, Docker runtime and Redis 6.2+ remain unverified.

### 7. Updated core CRM completeness

All 20 modules remain as classified in Phase T, except **Custom fields & tags** moves from PARTIAL to **COMPLETE** for the five supported entities, and **Organization settings** gains a real, functioning structured setting (record visibility) while remaining PARTIAL overall because tenant name/plan/status are still managed externally. **API keys & security settings** remains PARTIAL only for scope breadth/rotation UI. No essential workflow gap from Phase T remains unimplemented.

### 8. Verdict

Build-ready: **YES**. Demo-ready for disposable local data: **YES**. Production-ready: **NO**

## Phase W1 — release blocker resolution

Baseline verified: backend `06f227f`, frontend `6814a2d`, both clean on `master` with no remotes. No history was rewritten and nothing was published.

### Blocker results

| Blocker | Status | Evidence |
|---|---|---|
| Name/trademark | EXTERNAL ACTION REQUIRED | `docs/NAME_AND_TRADEMARK_REVIEW.md`: Xero Limited claims the "Xero" mark for accounting software; public repositories and npm packages already use xero-crm/xero names; no legal clearance obtained |
| MIT ownership | EXTERNAL ACTION REQUIRED | `docs/LICENSE_OWNERSHIP_REVIEW.md`: standard MIT text with placeholder holder/year; Git author metadata is not ownership evidence |
| Linux install | NOT VERIFIED | `docs/verification/LINUX_INSTALLATION.md`: no usable Linux distribution via WSL |
| macOS install | NOT VERIFIED | `docs/verification/MACOS_INSTALLATION.md`: no macOS host |
| Docker runtime | NOT VERIFIED | `docs/verification/DOCKER_RUNTIME.md`: Docker CLI absent; static review only |
| Redis 6.2+ | NOT VERIFIED | `docs/verification/REDIS_COMPATIBILITY.md`: local Redis 5; Redis 7 provisioning failed |
| SMTP | VERIFIED (local disposable) | `docs/verification/SMTP_VERIFICATION.md`: local SMTP receiver, 10/10 checks, no external credentials |
| WhatsApp/Meta | EXTERNAL ACTION REQUIRED | `docs/verification/WHATSAPP_META_VERIFICATION.md`: no disposable Meta credentials |

### Security follow-up and defect fix

`docs/SECURITY_FOLLOWUP_W1.md` classifies all six Phase U limitations. Five are intentional system-actor or aggregate behaviors and remain documented without new privileges. One genuine defect was fixed: related-resource creation paths validated parent IDs by tenant only, so a TEAM-mode user could attach contacts, notes, tasks, activities, files, custom-field values, email or WhatsApp records to an invisible customer/lead/deal. `visibleParentWhere()` now applies the existing visibility predicate in eight services, with optional user context supplied by controllers. System actors remain tenant-wide by design; no new permission framework or schema was introduced.

A manual follow-up review found and fixed four defects: Activity update/delete, Note delete, a contact-relation predicate bug in `relatedVisibilityWhere()`, and a queue enqueue hang when Redis is unavailable (now fail-fast 503). Regression `scripts/local-phase-w1-security.mjs`: **19/19 PASS**, including three new queue-service unit tests and a live 503-in-140-ms probe.

### Exact changes

Backend: `package.json` (license metadata `MIT`), `src/common/visibility/visibility.util.ts`, the activities/contacts/custom-fields/email/files/notes/tasks/whatsapp services and controllers, review/verification/checklist docs and the Phase W1 security smoke. Frontend: `package.json` license metadata plus mirrored review/verification/checklist documents. No migrations, no new dependencies.

### Verification and verdicts

Backend: build PASS, Prisma validation PASS, 44 suites / 248 tests PASS, E2E 4/4 PASS, audit 0 advisories. Frontend: 127 Vitest tests PASS, typecheck PASS, build PASS, audit 0 advisories. Secret scan: 0 suspicious blobs in both histories. Live W1 security: 19/19.

Build-ready: YES. Windows install-ready: YES (Phase V fresh clone). Linux/macOS install-ready: NOT VERIFIED. Docker-ready: NOT VERIFIED. Redis-compatible on 6.2+: NOT VERIFIED. Provider-verified: PARTIAL (local SMTP only). Security-reviewed: YES with documented limitations. Public-repository-ready: NO. Production-ready: NO. — Docker runtime, Redis 6.2+, real SMTP/Meta providers and system-actor visibility policy still require verification before any production claim.
