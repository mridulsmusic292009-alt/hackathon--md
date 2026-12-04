# HAQ 2.0 — Part 6A Deployment & Rollback Guide

---

## 1. Environment Configuration Matrix

| Variable | Development | Staging | Production |
|---|---|---|---|
| `NODE_ENV` | `development` | `production` | `production` |
| `PORT` | `4000` | `4000` | `4000` (behind TLS proxy) |
| `CORS_ORIGIN` | `http://localhost:5173` | Exact staging origin (`https://staging...`) | Exact HTTPS domain(s) |
| `HAQ_DISABLE_LIVE_AI` | `true` or `false` | `false` | `false` |
| `GEMINI_API_KEY` | Local dev key or empty | Non-prod staging key | Secret Manager key (never committed) |
| `HAQ_ADMIN_TOKEN` | Local secret (>= 24 chars) | Secret Manager token | Rotated Secret Manager token |
| `DATABASE_URL` | Optional local Postgres | Managed TLS Postgres (`pgvector`) | Managed encrypted TLS Postgres + encrypted backups |
| `BHASHINI_API_KEY` / `BHASHINI_USER_ID` | Optional / empty | Staging ULCA keys | Production ULCA keys |

---

## 2. Database Migration & Build Verification

```powershell
# Verify schema apply (when DATABASE_URL is configured)
psql "$DATABASE_URL" -f legal-knowledge/db/schema.sql

# Run full automated regression suite
npm test

# Build frontend static bundle
npm run build:frontend
```

---

## 3. Pre-Deployment Checklist

- [ ] Real citizen OAuth/session provider enabled if cross-device cases are persisted.
- [ ] `zod` dependency advisory (`GHSA-mrhx-c7xc-m3w5`) resolved and re-audited (`npm --prefix backend audit --omit=dev`).
- [ ] `NODE_ENV=production`, strict `CORS_ORIGIN`, strong `HAQ_ADMIN_TOKEN`, and TLS `DATABASE_URL` configured via secret manager.
- [ ] `GET /api/v1/health` confirms `ok: true` and `privacy_policy.stores_citizen_conversations: false`.
- [ ] Zero real API keys or `.env` files committed to Git.

---

## 4. Rollback Checklist

1. Stop new container/process rollout and route reverse proxy traffic back to the previous verified release tag.
2. Restore Postgres snapshot only if schema-destructive changes occurred (all Haq Part 1–6 DDL uses additive `CREATE TABLE IF NOT EXISTS`).
3. Verify `GET /api/v1/health`, `POST /api/v1/guide` (including immediate emergency test `112`), and `GET /api/v1/admin/collection/coverage`.
4. Review `/api/v1/expansion/maintenance` failed job alerts before re-enabling scheduled ingestion.
