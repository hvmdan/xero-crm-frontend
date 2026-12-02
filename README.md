# Xero CRM — Frontend

[![Frontend CI](https://github.com/hvmdan/xero-crm-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/hvmdan/xero-crm-frontend/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](package.json)
[![React 18](https://img.shields.io/badge/React-18-61dafb.svg)](https://react.dev)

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

## Run with Docker

This repository ships a production `Dockerfile` (multi-stage build served by nginx). The backend repository's `docker-compose.yml` exposes it as an optional `web` service, so with this repo cloned alongside `CRM/`:

```bash
# from the CRM/ directory
docker compose --profile web up
```

The SPA is served on `http://localhost:8080` and calls the API at `VITE_API_BASE_URL`, which is baked into the image at build time (default `http://localhost:3000/api/v1`). Add `http://localhost:8080` to the backend `FRONTEND_URL` so CORS allows the browser origin.

> Docker was not available in the preparation environment, so the image and `web` service have not been built or run; treat them as unverified.

## Verification

```bash
npm run typecheck
npm test
npm run build
npm audit --audit-level=moderate
```

Verification runs the Vitest unit/component tests, a TypeScript typecheck and a production build. See [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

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
- [Release process](RELEASING.md)

## Known limitations

- Access tokens are memory-only; reloading requires re-login.
- A `Dockerfile` and Compose `web` service exist but are unverified: Docker was unavailable in the preparation environment.
- Real SMTP and Meta delivery are unverified.
- API keys, scheduled workflows, workers and webhooks are tenant-wide system actors.
- Some related-resource creation paths need stronger user-context enforcement; analytics remain tenant-wide aggregates.
- AI insights use the backend's deterministic, rule-based endpoints (`ai:write` permission); no external AI provider is called.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Report vulnerabilities privately, never in public issues.

## License

MIT; see [LICENSE](LICENSE). Copyright (c) 2026 hvmdan1. Third-party dependencies remain under their own licenses, and this project grants no rights to third-party trademarks.
