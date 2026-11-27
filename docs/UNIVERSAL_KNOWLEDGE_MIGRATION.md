# Haq (हक़) — Universal Knowledge Migration Guide

**Last Updated:** 2026-11-28  
**Migration Strategy:** Additive, Backward-Compatible Evolution (Zero Rewrite, Zero Frontend Breakage)

---

## 1. Migration Principles

1. **Preserve Curated Ground Truth**: All 41 baseline verified records (`central.json`, `uttar_pradesh.json`), 29 directory contacts (`contacts.json`), 10 draft templates (`drafter.js`), PII redactor (`redactor.js`), and deterministic safety router (`router.js`) remain intact and operational.
2. **Zero API Contract Breakage**: Existing frontend views and E2E API contracts continue to receive exact expected fields on `GET /api/v1/health`, `GET /api/v1/domains`, `GET /api/v1/sources`, `GET /api/v1/directory`, `POST /api/v1/checklist`, `POST /api/v1/draft`, and `POST /api/v1/guide`.
3. **Incremental Layering**: New universal capabilities live in `backend/src/knowledge/*` and `legal-knowledge/universal/*`, exposing `/api/v1/knowledge/*` endpoints while upgrading `orchestrator.js`, `fallback.js`, `engine.js`, `gemini.js`, `validator.js`, and `verification.js`.

---

## 2. Phase-by-Phase Migration Executed

| Phase | Changes Delivered | Compatibility Guarantee |
|---|---|---|
| **Phase 1: Universal Registry & Corpus** | Added `legal-knowledge/registry/jurisdictions_india.json` (Central + 28 States + 8 UTs), `legal-knowledge/universal/sources_index.json` (22 `SRC-UNI-*` sources with `passages[]`), `legal-knowledge/universal/historical_sources.json` (4 `SRC-HIST-*` records), `backend/src/knowledge/registry.js`, and additive PostgreSQL tables in `legal-knowledge/db/schema.sql` + `backend/scripts/ingest.js`. | Legacy `getAllLocalSources()` stays at 41; `GET /api/v1/sources` defaults to 41 unless `include_universal=true` or exact `SRC-*` ID lookup is queried. |
| **Phase 2: Ingestion & Continuous Sync** | Added `legal-knowledge/ingestion/feeds.json`, `backend/src/knowledge/ingestion.js` (4 connectors, official domain allowlist, `robots.txt` check, anti-bot abort, SHA-256 diff versioning, supersession detection, conflict flagging), and `backend/scripts/sync-knowledge.js` (`npm run sync:knowledge`). | Offline-safe (`--dry-run` and injectable `fetchImpl`); runtime-ingested sources strictly default to `ingested_unverified`. |
| **Phase 3: Dynamic Hybrid RAG & Discovery** | Added `backend/src/knowledge/retriever.js`, `discovery.js`, `coverage.js`; removed 10-domain enum lock in `gemini.js`; expanded `engine.js` to 37 jurisdictions + `extractOpenEndedQueryProfile`; upgraded `fallback.js` Step 4 to compose `guidance_ready` workflows dynamically from retrieved universal sources; added `/api/v1/knowledge/*` routes in `api.js`. | Existing UP/Central playbooks, `needs_clarification` (ambiguous pension), `unverified_jurisdiction` (unsupported state schemes), and `insufficient_sources` (truly unindexed queries) remain intact. |
| **Phase 4: Automated Tests & Browser Check** | Added 6-suite `tests/universal-knowledge-engine.test.js` to `npm test`; verified all 79 unit + API E2E tests and live browser session on port `4011`. | Zero modifications to `frontend/`. |
| **Phase 5: Documentation** | Created the 5 required docs and updated `PLATFORM_OVERVIEW_AND_CHANGELOG.md`, `API_REFERENCE.md`, and `README.md`. | All paths, counts, and endpoints verified against code and test runs. |

---

## 3. PostgreSQL + pgvector Migration Steps (When `DATABASE_URL` Is Configured)

1. Run `npm run ingest` — applies `legal-knowledge/db/schema.sql` (`CREATE TABLE IF NOT EXISTS` for both v2 tables and v3 `universal_sources`, `source_versions`, `ingestion_jobs`, `source_conflicts`), seeds all 37 jurisdictions, and upserts all 67 registry records.
2. Run `npm run sync:knowledge` — executes a feed check across `legal-knowledge/ingestion/feeds.json`.
3. Optionally enable scheduled sync in long-running server deployments by calling `startKnowledgeScheduler()`.
