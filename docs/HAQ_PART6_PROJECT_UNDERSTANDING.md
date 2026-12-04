# HAQ 2.0 — Part 6A Project Understanding & Pre-Implementation Audit

**Date:** 2026-11-28  
**Scope:** Complete end-to-end repository audit across Parts 1–5 prior to implementing Part 6A (All-India Expansion & Production Readiness — Backend).

---

## 1. Complete System Architecture

- **Backend Runtime (`backend/server.js`, `backend/src/config.js`):** Node.js ESM Express server protected by `helmet`, `cors` (restricted to `CORS_ORIGIN` in production), `64kb` JSON limit, `60 req/min` rate limiter on `/api/`, and redacted request logging (zero PII/tokens logged).
- **Functional Pillars:**
  - **Part 1 (`understanding/`, `orchestration/`, `knowledge/`):** Extensible `QueryUnderstandingSchema`, 7-action `universalOrchestrator.js`, and pluggable `KnowledgeProvider` contracts.
  - **Part 2 (`collection/`):** 20-field `CollectionSourceSchema`, 8 format extractors + OCR gate, 19-field versioned storage preserving history, SSRF guards, `SourceMonitor`, and `HAQ_ADMIN_TOKEN`-guarded `/api/v1/admin/collection/*`.
  - **Part 3 (`retrieval/`):** `RetrievalPlanner`, `HybridRetriever`, `PassageRetriever` (section & PDF page preservation), 16-field `StructuredEvidenceSchema`, contradiction/freshness analyzer, prompt-injection sanitizer, bounded `ExternalResearchProvider`, and `RetrievalEvaluator`.
  - **Part 4 (`reasoning/`):** `analyzeCitizenSituation()`, 9-tier `evaluateJurisdictionApplicability()`, 6-tier `reasonOverEvidence()`, 8-part `buildReliableDecision()`, credential-safe clarifications, 5-outcome qualitative `assessReliability()` (zero `%`), and post-LLM `enforceSafetyAndRoleGuard()`.
  - **Part 5 (`actionCentre/`):** SHA-256 `x-citizen-token` owner isolation, 9-status `ActionCentreStore`, guidance -> editable action plans, metadata-only checklists (`upload_supported: false`), editable non-submitted draft wrapper, scheme eligibility assistance, verified authority directory, and deadline-guarded reminders.
- **Database (`legal-knowledge/db/schema.sql`):** PostgreSQL + `pgvector` schema covering static sources, universal sources, Part 2 collections, and Part 5 citizen case tables (runtime degrades cleanly to in-memory/local JSON when `DATABASE_URL` is unset).
- **Frontend (`frontend/`):** React/TypeScript/Vite SPA communicating over `/api/v1/*` (not modified in Part 6A).

---

## 2. Existing Feature Inventory (Verified Running)

- **Baseline Tests (`npm test`):** **62/62 passed** across all 13 unit/integration test suites (`3367.48 ms`), 0 failures.
- **API E2E Baseline (`tier1`, `tier2`, `tier3`):** 40/40 passed (`sources_count: 41`, `domains_count: 10`, `directory_count: 29`, `total: 41` on unfiltered `/sources`, 10 draft templates, 60 req/min rate limit).
- **Jurisdiction Registry (`legal-knowledge/registry/jurisdictions_india.json`):** Tracks Central + 28 States + 8 UTs (`37` canonical codes) plus 5 `local_governance_tiers`.

---

## 3. Technical Debt

1. Citizen case/reminder store (`ActionCentreStore`) is ephemeral in-memory by default until persistent PostgreSQL wiring and citizen OAuth/session auth are added.
2. `npm --prefix backend audit --omit=dev` reports **1 high-severity advisory** on `zod` (`<4.6.6`, installed `^3.24.2`, `GHSA-mrhx-c7xc-m3w5`: memory exhaustion on oversized constrained collections — mitigated partially by `64kb` body limits and `.max()` bounds, requires major upgrade review in Part 6B/maintenance).
3. Live PostgreSQL (`DATABASE_URL`), OCR binary, and BHASHINI keys are unset in local dev environments.

---

## 4. Missing Production Requirements Addressed in Part 6A

1. Structured All-India State Expansion Registry allowing pluggable state packages (`official_sources`, `departments`, `schemes`, `legislation`, `portals`, `grievances`, `district_authorities`, `local_guidance`) with honest 8-state coverage assessment (zero fake pan-India verification).
2. Auditable Knowledge Maintenance Engine (`compareDocumentVersions`, review queue, explicit `changed_webpage_not_auto_law_change` guard, separate `publication_date` vs `effective_date`).
3. Extended Multilingual Architecture covering additional Indian scripts (Marathi, Bengali, Tamil, Telugu, Gujarati, Kannada, Punjabi) with per-language benchmark evaluation and source-title preservation.
4. Modular Voice (`createSpeechOrchestrator` with BHASHINI + browser + typed fallback, `stores_voice_recordings: false`) & Low-Bandwidth pagination/caching (`buildLowBandwidthResponse`, `public_safe_only` vs `private_no_store`).
5. Documented Security Risk Register, Measured Performance Report, Dev/Staging/Prod Deployment & Rollback Guide, and 24-scenario Integrated System Evaluation.

---

## 5. Security and Privacy Risks (Audit Snapshot)

- **`zod` Dependency (`GHSA-mrhx-c7xc-m3w5`, High):** Installed `3.24.2` vulnerable to crafted huge arrays unless bounded; Haq bounds payload size (`64kb`) and Zod `.max(...)` on public schemas, but upgrading `zod` to `>=4.6.6` remains open before wide public launch.
- **No Full Citizen OAuth / Session IdP:** Protected `/action-centre/cases/*` uses opaque `x-citizen-token` SHA-256 hashing (`min 16 chars`); lacks account recovery / MFA across devices.
- **Unencrypted At-Rest DB Backups / Unset `DATABASE_URL`:** Ephemeral memory in dev prevents persistent cross-restart leakage but loses user-saved plans until encrypted Postgres + automated backup encryption are provisioned.
- **Prompt Injection & SSRF:** Mitigated via `sanitizeRetrievedText()`, `<UNTRUSTED_RETRIEVED_EVIDENCE>` delimiters, `validateSafeSourceUrl()`, private IP blocking, and constant-time `HAQ_ADMIN_TOKEN`.

---

## 6. State-Expansion Readiness

- **Central Government (`IN-CENTRAL`) & Uttar Pradesh (`IN-UP`, `IN-UP-LKO`):** Verified for specified core citizen subjects (`verified_for_specified_subjects`).
- **Remaining 27 States & 8 UTs (`35` jurisdictions):** Registered with official portal URLs and Central law applicability flags only (`sources_identified`), never claimed as verified at state/local procedure level.

---

## 7. Deployment Strategy

- Single stateless-first Node.js Express backend service (`backend/server.js`) fronted by HTTPS reverse proxy + PostgreSQL (`pgvector`) when `DATABASE_URL` is configured, avoiding premature microservices.
- Environments separated into Development (`HAQ_DISABLE_LIVE_AI` optional, local JSON), Staging (non-prod `GEMINI_API_KEY`, separate DB), and Production (strict `CORS_ORIGIN`, `HAQ_ADMIN_TOKEN`, TLS Postgres, log aggregation without PII).

---

## 8. Part 6 Implementation Plan

Build `backend/src/expansion/{indiaJurisdictions,knowledgeMaintenance,multilingualEngine,voiceAndBandwidth,systemEvaluator}.js`, mount `/api/v1/expansion/*`, update `config.js` & `.env.example`, verify all 24 integrated scenarios + regressions, measure latency/memory, and write all 11 Part 6 docs + README/API/Changelog updates.
