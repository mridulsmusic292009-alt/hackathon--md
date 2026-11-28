# Haq (हक़) 2.0 — Part 2A Audit of Part 1 Backend

**Audit Date:** 2026-11-28  
**Scope:** Complete inspection of Part 1A backend modules, JSON knowledge datasets, PostgreSQL schema, and baseline tests prior to building Part 2A (`backend/src/collection/*`).

---

## 1. Part 1A Architecture & Reusable Components Verified

| Component | Path | Verified Role & Extensibility |
|---|---|---|
| **Contracts** | `backend/src/knowledge/contracts.js` | Defines `SourceMetadataSchema`, `KnowledgeSourceSchema`, `JurisdictionContextSchema`, `EvidenceReferenceSchema`, `QueryUnderstandingSchema`, `RetrievalRequestSchema`, `RetrievalResultSchema`, `OrchestrationDecisionSchema`, and `validateKnowledgeProvider`. Ready for Part 2A `CollectionStorage` to emit index-ready `KnowledgeSource` outputs. |
| **Providers & Orchestrator** | `backend/src/knowledge/providers.js`, `backend/src/orchestration/universalOrchestrator.js` | Supports pluggable `KnowledgeProvider` registration (`legacy_curated_packs`, `universal_hybrid_index`, `external_research_hook`) with `Promise.allSettled` isolation. Part 2A remains strictly separate from answer generation. |
| **Understanding** | `backend/src/understanding/universalQueryUnderstanding.js`, `engine.js` | Open-ended `QueryUnderstanding` without fixed enums; resolves Central + 28 States + 8 UTs via `legal-knowledge/registry/jurisdictions_india.json`. |
| **Existing Knowledge Collections** | `legal-knowledge/sources/central.json` (`27`), `uttar_pradesh.json` (`14`), `universal/sources_index.json` (`22`), `universal/historical_sources.json` (`4`), `directory/contacts.json` (`29`) | Preserved verbatim (`67` total records in `knowledge/registry.js`). |
| **Existing Ingestion & Registry** | `backend/src/knowledge/registry.js`, `backend/src/knowledge/ingestion.js`, `legal-knowledge/ingestion/feeds.json` | Provides `isApprovedOfficialUrl()` allowlist, `checkRobotsTxtPermission()`, `computeContentHash()`, and 7 priority feed definitions. **Part 2A Gaps Identified:** lacks SSRF private-IP/DNS/redirect validation, admin bearer-token authentication, 6-tier source authority classification, 20-field source registry, multi-format extractors (PDF/OCR/HTML/JSON/CSV/XML/API/dataset), 11-rule quality control, 9-stage document lifecycle status, and persistent versioned collection storage with exponential-backoff retry monitoring. |
| **Database Schema** | `legal-knowledge/db/schema.sql`, `backend/scripts/ingest.js` | PostgreSQL 16+ + `pgvector` schema with v2 + v3 tables (`universal_sources`, `source_versions`, `ingestion_jobs`, `source_conflicts`), gracefully falling back to local JSON when `DATABASE_URL` is unset. Can be extended additively with `collection_sources`, `collection_documents`, `collection_document_versions`, and `collection_ingestion_jobs`. |
| **Security & Logging** | `backend/server.js`, `backend/src/privacy/redactor.js`, `backend/src/safety/router.js` | Redacted HTTP logging (zero citizen payloads/tokens logged), `helmet`, `64kb` body cap, `60 req/min` rate limit, deterministic safety routing, and PII redaction. Note: `/api/v1/knowledge/ingest/run` and `POST /api/v1/knowledge/sources` had no admin authentication; Part 2A places all new collection & source-management operations under `requireAdminAuth` at `/api/v1/admin/collection/*`. |

---

## 2. Baseline Verification Before Part 2A Edits

- `npm test` (`HAQ_DISABLE_LIVE_AI=true`): **50/50 tests passing** across 9 suites.
- API E2E regression (`tier1-api-features.e2e.mjs`, `tier2-api-boundaries.e2e.mjs`, `tier3-api-combinations.e2e.mjs`): **40/40 subtests passing**.
- No changes made to `frontend/`; Part 1A intelligence and retrieval remain untouched.
