# Xero CRM — Frontend

React 18 + TypeScript + Vite SPA for the Xero CRM backend. This repository is one half of the project; clone `CRM/` alongside it.

> **Name and trademark:** "Xero CRM" is a working project name requiring trademark clearance before public release. This project is independent and is not affiliated with or endorsed by Xero Limited.

## What this app does

- Authenticates against the NestJS API with memory-only access tokens.
- Provides dashboards, customers/contacts, leads, pipelines/deals, tasks, activities, calendar, notifications, email, WhatsApp, files, analytics, reports, workflows, audit logs, custom fields, tags, organization settings, API keys and security settings.
- Renders custom fields dynamically on Customer, Lead, Deal, Contact and Task forms.
- Reflects the backend owner/team record visibility policy through the records returned by the API.

## Stack

React 18, TypeScript, Vite 6, Tailwind CSS 3, React Router 7, TanStack Query 5, React Hook Form 7, Zod 4, Recharts, Lucide React, Sonner and socket.io-client.

## Prerequisites

Node.js >= 20 and npm >= 10. The backend also needs PostgreSQL 16+ and Redis 6.2+; see `../CRM/docs/INSTALLATION.md`.

## Run locally

```bash
npm ci
cp .env.example .env
# Set VITE_API_BASE_URL=http://localhost:3000/api/v1
npm run dev
```

Open `http://localhost:5173`. The backend must be running at `http://localhost:3000` and its `FRONTEND_URL` must include `http://localhost:5173`.

Windows CMD: `copy .env.example .env`. Stop the dev server with `Ctrl+C`.

## Verification

```bash
npm run typecheck
npm run build
npm audit --audit-level=moderate
```

There is no frontend test runner; verification uses typecheck, production build and the backend's local browser smoke scripts. See [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## Configuration

The only frontend variable is `VITE_API_BASE_URL`, the API origin plus `/api/v1` with no trailing slash. See [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

## Relationship to backend

The SPA depends on backend endpoints and permissions. Module boundaries, record visibility, authentication and background jobs are documented in:

- [Architecture](docs/ARCHITECTURE.md)
- [Installation](docs/INSTALLATION.md)
- [Multi-tenancy](docs/MULTI_TENANCY.md)
- [Permissions](docs/PERMISSIONS.md)
- [API](docs/API.md)
- [Authentication](docs/AUTHENTICATION.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Backup and restore](docs/BACKUP_RESTORE.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)

## Known limitations

- Access tokens are memory-only; reloading requires re-login.
- Docker Compose has no frontend container; run Vite locally.
- Real SMTP and Meta delivery are unverified.
- API keys, scheduled workflows, workers and webhooks are tenant-wide system actors.
- Some related-resource creation paths need stronger user-context enforcement; analytics remain tenant-wide aggregates.
- AI endpoints are not implemented; deterministic lead scoring is backend-only.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Report vulnerabilities privately, never in public issues.

## License

MIT; see [LICENSE](LICENSE). Ownership is a documented placeholder pending confirmation. Third-party dependencies remain under their own licenses, and this project grants no rights to third-party trademarks.
