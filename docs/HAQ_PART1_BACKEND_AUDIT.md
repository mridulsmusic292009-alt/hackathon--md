# Haq (हक़) 2.0 — Part 1A Backend Audit Report

**Audit Date:** 2026-11-28  
**Scope:** Complete inspection of `backend/` source modules, `legal-knowledge/` datasets, `docs/`, and existing test suites (`npm test`).

---

## 1. Complete Backend Inventory & Verified Findings

| Module | Path | Verified Implementation Details |
|---|---|---|
| **Server & Security** | `backend/server.js` | Express app with `helmet({ contentSecurityPolicy: false })`, environment-aware `cors`, `express.json({ limit: '64kb' })`, `rateLimit` (`60 req/min` on `/api/`), redacted request logger (method/path/status/ms only — zero body or query params), HTTP `400` malformed-JSON handler, redacted `500` error handler. |
| **Configuration** | `backend/src/config.js` | Loads `.env` via `dotenv`, exports `geminiModel` (`gemini-4-hydrogen`), `geminiFallbackModel` (`gemini-3.5-flash-lite`), `geminiEmbeddingModel` (`gemini-embedding-001`), `geminiUseDecisionsSafety`, `databaseUrl`, and `hasLiveGeminiKey()` (honoring `HAQ_DISABLE_LIVE_AI=true`). Missing explicit env-configurable timeout & retry fields (`GEMINI_TIMEOUT_MS`, `GEMINI_MAX_RETRIES`). |
| **REST API** | `backend/src/routes/api.js` | Zod-validated `/api/v1/guide`, `/draft`, `/checklist`, plus `/health`, `/domains`, `/sources`, `/directory`, and `/api/v1/knowledge/*` (`sources`, `jurisdictions`, `coverage`, `search`, `discover`, `ingest/run`, `ingest/status`, `conflicts`). |
| **Gemini Adapter** | `backend/src/ai/gemini.js` | Uses official `@google/genai` (`GoogleGenAI` v1 + v1beta for `gemini-decision-1`), enforces `store: false` on `ai.interactions.create`, tracks aggregate token/call counters in memory, exports `safeParseModelJson()`, has `15000ms` hardcoded timeout and `maxAttempts` failover. System prompt updated for open-ended reasoning, though explicit separation of retrieved facts vs model explanations and configurable retry/timeout can be strengthened. |
| **PII Redactor** | `backend/src/privacy/redactor.js` | Deterministic ordered regex redaction (`otp` -> `bank_account` -> `ifsc` -> `pan` -> `aadhaar` -> `email` -> `phone` -> `address` -> `person_name` in Latin & Devanagari) executing before any external AI or discovery call. |
| **Safety Router** | `backend/src/safety/router.js` | Deterministic multilingual pattern detection (`IMMEDIATE_DANGER_PATTERNS`, `CHILD_EMERGENCY_PATTERNS`, `URGENT_SAFETY_PATTERNS`, `FINANCIAL_FRAUD_PATTERNS`, `ELDERLY_DISTRESS_PATTERNS`) executing BEFORE any LLM call; short-circuits immediate danger (`112`, `181`, `1090`, `1098`) and attaches urgent alerts (`1930`, `14567`). |
| **Understanding Engine** | `backend/src/understanding/engine.js` | Combines 25 `ISSUE_DETECTORS` (legacy regexes) + optional Gemini `understandProblem` + `resolveJurisdiction` (Central + 28 States + 8 UTs via `jurisdictions_india.json`) + `extractOpenEndedQueryProfile`. **Gap:** lacks a single Zod-validated `QueryUnderstanding` contract capturing `user_intent`, `people_and_institutions`, `dates_and_circumstances`, `needs_current_information`, and open-ended `connected_issues` without rigid sub-issue dependency. |
| **RAG Store & Validator** | `backend/src/rag/store.js`, `backend/src/rag/validator.js` | `store.js` loads 41 baseline records (`central.json` + `uttar_pradesh.json`) with optional `pgvector` HNSW + `tsvector` or local token scoring. `validator.js` validates output with `GuidanceResponseSchema`, strips unverified/repealed `source_ids`, strips banned guarantee phrases, flags UP vs Central RTI mismatches, and enforces the non-lawyer disclaimer. |
| **Knowledge Subsystems** | `backend/src/knowledge/{registry,retriever,discovery,ingestion,coverage}.js` | Provides `67` normalized registry entries (`41` baseline + `22` universal + `4` historical), hybrid BM25 + trigram/embedding retrieval, `.gov.in`/`.nic.in` discovery, and coverage dashboard. **Gap:** lacks formal `contracts.js` (9 reusable Zod interfaces) and pluggable `KnowledgeProvider` / `OrchestrationDecision` abstraction layers. |
| **Workflows** | `backend/src/workflows/{orchestrator,fallback,checklist,drafter,verification}.js` | `orchestrator.js` runs Stages 1–6 inline rather than delegating to a dedicated `UniversalOrchestrator` decision layer; `fallback.js` preserves 25 `SUB_ISSUE_PLAYBOOKS` + dynamic universal Step 4; `drafter.js` provides 10 placeholder-marked drafts; `verification.js` emits rule-based badges (zero fake `%`). |

---

## 2. Residual Topic-Pack Dependencies Identified

1. **`ISSUE_DETECTORS` & `SUB_ISSUE_PLAYBOOKS` coupling**: `engine.js` maps matched keywords to `sub_issue` strings consumed by `fallback.js` (`SUB_ISSUE_PLAYBOOKS`) and `checklist.js` (`CHECKLIST_TEMPLATES`), plus `legacyPrimaryDomain` (`women_safety`, `pension`, `consumer`, `police`, `general`) passed into `retrieveSources()`.
2. **Inline retrieval in `orchestrator.js`**: `orchestrator.js` calls `retrieveSources()`, `retrieveUniversalKnowledge()`, and `discoverExternalOfficialSources()` directly instead of dispatching through a pluggable `KnowledgeProvider[]` interface and formal `OrchestrationDecision`.
3. **Missing Part 1A Contracts**: No unified `contracts.js` exists yet for `KnowledgeSource`, `KnowledgeProvider`, `RetrievalRequest`, `RetrievalResult`, `SourceMetadata`, `JurisdictionContext`, `EvidenceReference`, `QueryUnderstanding`, and `OrchestrationDecision`.
4. **Current-Information Detection**: Queries requiring live/current rules (e.g., today's interest rates, latest 2026 fee circulars, newly revised limits) are not explicitly flagged as `needs_current_information: true` in understanding or routed to an `OrchestrationDecision` (`request_external_research`).

---

## 3. Baseline Test Verification

- `npm test` executed prior to Part 1A edits (`HAQ_DISABLE_LIVE_AI=true`): **39/39 tests passing** across 8 suites (`api.test.js`, `privacy.test.js`, `rag-validator.test.js`, `safety.test.js`, `workflows.test.js`, `universal-platform.test.js`, `prompt3-fixes-and-features.test.js`, `universal-knowledge-engine.test.js`).
- API E2E suites (`tier1-api-features.e2e.mjs`, `tier2-api-boundaries.e2e.mjs`, `tier3-api-combinations.e2e.mjs`): **40/40 subtests passing**.
