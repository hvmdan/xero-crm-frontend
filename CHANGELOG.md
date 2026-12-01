# Changelog

All notable changes to Xero CRM are documented here. This file uses an "Unreleased" section for prepared work.

## Unreleased

### Prepared for open-source release

- Added MIT license with ownership placeholder, `.env.example` templates, architecture/installation/configuration/database/API/authentication/multi-tenancy/permissions/deployment/backup/troubleshooting documentation, contribution standards, code of conduct, security policy, issue/PR templates and changelog.
- Completed repository secret/history scan; no probable real secrets were found in tracked history.
- Documented Xero CRM name/trademark clearance as a public-release blocker.
- Added a Vitest + Testing Library test runner (`npm test`) with unit tests for `src/lib/utils.ts` and component tests for the shared `DataTable`.
- Extended the unit suite to the API client (token/auth handling and 401 refresh), custom-field validation/conversion, calendar math, analytics range resolution, dashboard formatting/range resolution, theme persistence, and the security surfaces (session restoration, permission/role resolution, the route guard and auth provider lifecycle); upgraded Vitest to v5, which clears all npm audit advisories.

## Phase U — essential CRM completion

- Added owner/team record visibility with default tenant-wide behavior and administrator bypass.
- Added custom-field rendering and value persistence to Customer, Lead, Deal, Contact and Task forms.
- Added visibility-aware reports and workflow executions.

## Phase T — security closure

- Encrypted webhook secrets at rest, added opt-in replay protection, SSRF-safe delivery and WhatsApp tenant credentials.

## Phase S — compatibility

- Upgraded NestJS to the patched 11.1.18 line; achieved zero dependency advisories.
- Added Redis throttler storage, explicit trust proxy and health readiness semantics.

## Phase R — hardening

- Added per-type custom-field validation, suspended-tenant rejection, 2FA lockout fixes, private notification rooms, safe file deletion and high-severity dependency remediation.

Earlier phase history is preserved in `crm-frontend/AUDIT.md` and the Git log.
