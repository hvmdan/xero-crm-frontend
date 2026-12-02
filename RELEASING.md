# Releasing Xero CRM (frontend)

The frontend is released in lockstep with the backend. The version in `package.json` must match the backend's, and the same `vX.Y.Z` tag is pushed to both repositories.

The full process (versioning, checklist, tag convention, rollback) lives in the backend repository: [`../CRM/docs/RELEASING.md`](../CRM/docs/RELEASING.md).

Pushing a `v*` tag to this repository triggers `.github/workflows/release.yml`, which builds the SPA and publishes a GitHub Release with auto-generated notes.

```bash
git tag -a v1.0.0 -m "Xero CRM v1.0.0"
git push origin v1.0.0
```
