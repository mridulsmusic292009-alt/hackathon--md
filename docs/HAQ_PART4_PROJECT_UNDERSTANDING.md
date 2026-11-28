# HAQ 2.0 — Part 4A Project Understanding & Pre-Implementation Audit

**Date:** 2026-11-28  
**Scope:** Complete codebase audit across Parts 1–3 prior to building Part 4A (Reliable Answer & Decision Engine — Backend).

---

## 1. Existing Architecture

- **Server & Security (`backend/server.js`, `backend/src/config.js`):** Express 4 ESM app with `helmet`, `cors`, `64kb` JSON limit, `60 req/min` rate limiter on `/api/`, redacted operational logging (zero message body / PII / secret logging), and strict server-side `GEMINI_API_KEY` and `HAQ_ADMIN_TOKEN`.
- **Routing (`backend/src/routes/api.js`, `adminCollection.js`):**
  - Citizen & universal APIs under `/api/v1/`: `/health`, `/domains`, `/sources`, `/checklist`, `/guide`, `/draft`, `/directory`.
  - Knowledge APIs: `/knowledge/*`.
  - Protected collection APIs: `/admin/collection/*`.
  - Part 3 retrieval APIs: `/retrieval/search`, `/retrieval/research`, `/retrieval/evaluate`.
- **Privacy & Safety (`backend/src/privacy/redactor.js`, `backend/src/safety/router.js`):**
  - Pre-AI redaction for Aadhaar, phone, PAN, IFSC, bank account, OTP, email, addresses, and names.
  - Multilingual deterministic safety detector (`immediate` danger / suicide, `child_safety` 1098, `domestic_violence_or_threat` 181/1090, `financial_fraud` 1930, `elderly_support` 14567) executing before AI questionnaires.

---

## 2. What Parts 1–3 Actually Implemented

- **Part 1 (`understanding/`, `orchestration/universalOrchestrator.js`, `knowledge/contracts.js`, `providers.js`):**
  - Extensible `QueryUnderstandingSchema` with zero fixed topic-pack enums, supporting Hindi (Devanagari), Hinglish, English, and multi-issue queries.
  - 7 canonical orchestrator actions and pluggable `KnowledgeProvider` contracts (`legacy_curated_packs`, `universal_hybrid_index`, `collected_documents_index`).
- **Part 2 (`backend/src/collection/` & `legal-knowledge/db/schema.sql`):**
  - 20-field `CollectionSourceSchema`, 6 reliability classes, 5 document stages, 8 format extractors + OCR gate, 19-field versioned storage preserving historical snapshots, SSRF/DNS/MIME/size guards, `SourceMonitor`, and `HAQ_ADMIN_TOKEN` enforcement.
- **Part 3 (`backend/src/retrieval/`):**
  - `RetrievalPlanner`, `HybridRetriever` (BM25+exact legal ID keyword + bilingual concept/embedding semantic search, metadata filters, jurisdiction-precedence cap, LRU/TTL cache, pagination), `PassageRetriever` (section & PDF `[Page N]` preservation), 16-field `StructuredEvidenceSchema`, `analyzeContradictionsAndFreshness()`, prompt-injection sanitizer + `<UNTRUSTED_RETRIEVED_EVIDENCE>` Gemini framing, bounded `ExternalResearchProvider`, and deterministic `RetrievalEvaluator` (`recall@5: 0.9167`, `mrr: 1.0`, `jurisdiction_accuracy: 1.0`).

---

## 3. Missing or Incomplete Dependencies for Part 4A

1. **Situation Analysis Layer:** `universalQueryUnderstanding.js` captures entities and issues, but lacks a dedicated `SituationAnalysis` layer explicitly structuring *what happened, who is involved, citizen goal, responsible authority tier, issue relationship notes, and verification gaps*.
2. **Jurisdiction & Authority Applicability Evaluator:** Retrieval scores jurisdiction, but lacks per-document legal applicability tagging (`directly_applicable`, `central_applicable`, `state_specific_inapplicable`, `unverified_local`) across all 9 Indian authority tiers plus targeted `material_missing_facts`.
3. **Evidence-Based Reasoning & Claim Mapping:** `validateAndGroundGuidance()` checks `source_ids` presence in `retrievedSources`, but lacks explicit 6-tier `SOURCE_BINDING_TIERS` classification, structured `claim_evidence_map[]`, version/effective-date checks, and unsupported-claim rejection records.
4. **Generic 8-Part Decision Engine:** `fallback.js` / Gemini compose responses, but there is no unified, category-agnostic `buildReliableDecision()` producing all 8 required decision pillars.
5. **Sensitive-Credential-Guarded Clarification Engine:** Clarification is currently limited to `pension_authority_type` in `workflows/orchestrator.js`; no general clarification generator exists with explicit `why_needed`, partial-info progression, stateless `session_context` re-evaluation, or PII/OTP/Aadhaar/bank credential prohibition.
6. **Reliability Assessment & Post-LLM Safety Guard:** `workflows/verification.js` builds UI badges cleanly without `%`, but lacks an 8-factor qualitative reliability evaluator (`RELIABILITY_OUTCOMES`) and a dedicated post-LLM `enforceSafetyAndRoleGuard()` preventing Gemini output from overriding deterministic safety strips, urgencies, or disclaimers.

---

## 4. Existing Functionality That Must Be Preserved

- **Observed Baseline (`npm test`):** **57/57 passed** across all 11 suites (`2472.62 ms`), 0 failed, 0 skipped under `HAQ_DISABLE_LIVE_AI=true`.
- **API E2E Baseline (`tier1`, `tier2`, `tier3`):** 40/40 passed (`sources_count: 41`, `domains_count: 10`, `directory_count: 29`, unfiltered `/sources` `total: 41`, zero `%` in `verification_summary`, strict `SRC-*` IDs in `sources[]`, `60 req/min` rate limit).
- Frontend files under `frontend/` must remain untouched (`backend-only` phase).

---

## 5. Part 4 Integration Plan

1. Create modular Part 4A engine under `backend/src/reasoning/` (`situationAnalysis.js`, `jurisdictionEngine.js`, `evidenceReasoning.js`, `decisionEngine.js`, `clarificationEngine.js`, `reliabilityEngine.js`).
2. Integrate into `backend/src/workflows/orchestrator.js` inside `finalizeResponse()` (including safety short-circuit compatibility), update `GuidanceResponseSchema` in `backend/src/rag/validator.js`, and add `POST /api/v1/decision/analyze` in `backend/src/routes/api.js`.
3. Verify with 17 new automated tests in `tests/haq-part4a-decision-engine.test.js`, full `npm test`, API E2E (`tier1`, `tier2`, `tier3`), and 7 Part 4 docs.

---

## 6. Known Risks & Compatibility Requirements

- **No `%` in `verification_summary` or `reliability_assessment`:** E2E tests explicitly reject `%` in `verification_summary`, and Phase 6 prohibits arbitrary numeric confidence percentages.
- **No `SRC-*` Contamination:** `sources[]` must keep verified `SRC-*` items so existing `Tier 1` and `Tier 3` referential integrity assertions continue passing.
- **Stateless Privacy & Immutable Safety:** No chat persistence; post-LLM guard must restore emergency/urgent `safety_strip` and `safety_alert` if altered.
