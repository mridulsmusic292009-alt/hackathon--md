# Haq (हक़) 2.0 — Part 1A Universal Intelligence Backend Architecture

**Last Updated:** 2026-11-28  
**Scope:** Part 1A (Universal Query Understanding, Extensible Knowledge Contracts, Pluggable Knowledge Providers, Central Orchestration, Gemini Hardening, and Safety/Privacy Invariants).

---

## 1. Layered Architecture Separation

Part 1A separates citizen problem processing into four cleanly decoupled layers:

1. **Deterministic Safety & Privacy Guard (`privacy/redactor.js`, `safety/router.js`)**
   - PII redaction (`otp`, `bank_account`, `ifsc`, `pan`, `aadhaar`, `email`, `phone`, `address`, `person_name`) executes before any external AI or discovery call.
   - Deterministic emergency routing (`112`, `181`, `1090`, `1098`, `1930`, `14567`) executes before any LLM call; Gemini (`gemini-decision-1`) acts only as an optional secondary signal.
2. **Universal Query Understanding Layer (`understanding/universalQueryUnderstanding.js`, `understanding/engine.js`)**
   - Produces a Zod-validated `QueryUnderstanding` contract (`QueryUnderstandingSchema`) with zero fixed topic enum.
   - Extracts `user_intent`, `problem_description`, `language` & `script_language` (Hindi, Hinglish, English, plus extensible Indian script detection), `relevant_entities`, `people_and_institutions`, `dates_and_circumstances`, `applicable_jurisdiction` (`JurisdictionContext`), `missing_information`, open-ended `connected_issues[]`, `potential_urgency`, `required_knowledge_and_evidence` (including `needs_current_information`), and `suggested_next_action`.
3. **Central Knowledge Orchestrator & Pluggable Providers (`orchestration/universalOrchestrator.js`, `knowledge/contracts.js`, `knowledge/providers.js`)**
   - Dispatches `RetrievalRequest` across any registered `KnowledgeProvider` implementations (`legacy_curated_packs`, `universal_hybrid_index`, plus runtime-registered DB/API/external providers) via `Promise.allSettled`, isolating individual provider failures.
   - Emits a formal `OrchestrationDecision` across 7 actions:
     1. `answer_with_verified_info`
     2. `search_existing_rag`
     3. `search_multiple_collections`
     4. `ask_clarifying_question`
     5. `request_external_research`
     6. `refer_human_authority`
     7. `return_limitation_notice`
4. **Grounded Answer Composition & Independent Citation Validation (`ai/gemini.js`, `workflows/fallback.js`, `rag/validator.js`, `workflows/verification.js`)**
   - Validates `llmJson` core fields before accepting live Gemini output (`mode: 'gemini_live'`); incomplete/invalid/timed-out Gemini responses fail over cleanly to `local_fallback`.
   - `validator.js` strips fabricated or repealed `SRC-*` IDs, removes banned outcome guarantees, and enforces the non-lawyer limitation.

---

## 2. Extensible Knowledge Contracts (`backend/src/knowledge/contracts.js`)

| Contract | Exported Validator / Schema | Purpose |
|---|---|---|
| `SourceMetadata` | `SourceMetadataSchema` | Tracks issuing authority, government level, jurisdiction, subjects, dates, `authority_level`, `verification_status`, `retrieval_status`, `document_version`, `active_status`, `superseded_by_id`. |
| `KnowledgeSource` | `KnowledgeSourceSchema` | Canonical normalized document + `SourceMetadata` + passage chunks (`passages[]`). |
| `JurisdictionContext` | `JurisdictionContextSchema` | `level` (`central`, `state`, `ut`, `district`, `local`, `both`, `unknown`), `state`, `state_code`, `district`, `local_tier`, `verified`, `jurisdiction_codes[]`. |
| `EvidenceReference` | `EvidenceReferenceSchema` | Passage-level citation (`source_id`, `passage_id`, `official_url`, `authority_level`, `verification_status`, `excerpt`, `score`, `provider_id`). |
| `QueryUnderstanding` | `QueryUnderstandingSchema` | Open-ended structured query analysis without fixed topic enums. |
| `RetrievalRequest` | `RetrievalRequestSchema` | Standardized query + understanding + filters passed to every `KnowledgeProvider`. |
| `RetrievalResult` | `RetrievalResultSchema` | Normalized provider output (`ok`, `error`, `sources`, `evidence_references`, `superseded_notices`, `conflict_warnings`, `top_score`, `latency_ms`). |
| `OrchestrationDecision` | `OrchestrationDecisionSchema` | Records chosen action, reason, `selected_providers`, `requires_external_research`, `human_authority_referral`, `confidence_basis`, `fallback_used`, `retrieval_errors`. |
| `KnowledgeProvider` | `validateKnowledgeProvider()` | Interface `{ id, name, collectionType, supports(request), retrieve(request) }` for future local collections, databases, official APIs, and Part 2 external research providers. |

---

## 3. Gemini Integration & Resilience (`backend/src/config.js`, `backend/src/ai/gemini.js`)

- Official `@google/genai` SDK (`Interactions API` v1 with `store: false` and optional `v1beta` Decisions API).
- Configurable via env: `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL`, `GEMINI_FAST_MODEL`, `GEMINI_EMBEDDING_MODEL`, `GEMINI_TIMEOUT_MS` (default `15000`), `GEMINI_MAX_RETRIES` (default `1`).
- Enforces `withTimeout` promise race + bounded failover retries + `safeParseModelJson` + core-field validation before accepting live output.

---

## 4. Required Frontend Integration Contracts (For Parallel Frontend Team)

All existing `POST /api/v1/guide` fields remain **100% unchanged**. The backend now emits the following **optional additive fields** on `GuidanceResponse` that the frontend can adopt progressively without breaking existing views:

1. **`query_understanding`** (`QueryUnderstanding`):
   - `user_intent`: `string`
   - `people_and_institutions`: `string[]`
   - `dates_and_circumstances`: `string[]`
   - `missing_information`: `string[]`
   - `connected_issues`: `Array<{ id, subject, domain_hint, sub_issue, title_en, title_hi, summary_en, summary_hi }>`
   - `required_knowledge_and_evidence`: `{ subjects, evidence_types, needs_current_information, current_info_reason }`
2. **`orchestration_decision`** (`OrchestrationDecision`):
   - `action`: `'answer_with_verified_info' | 'search_existing_rag' | 'search_multiple_collections' | 'ask_clarifying_question' | 'request_external_research' | 'refer_human_authority' | 'return_limitation_notice'`
   - `requires_external_research`: `boolean`
   - `human_authority_referral`: `boolean`
   - `confidence_basis`: `string`
   - `retrieval_errors`: `Array<{ provider_id, error }>`
3. **`evidence_references`** (`EvidenceReference[]`) & **`retrieved_passages`**: Passage-level citations (`passage_id`, `section_or_page`, `excerpt`, `official_url`, `verification_status`).
4. **`superseded_notices[]`** & **`discovered_sources[]`**: Historical law transition explanations (e.g. IPC/CrPC/IEA -> BNS/BNSS/BSA 2024) and unverified external `.gov.in` links (`verification_status: 'discovered_unverified'`).
5. **Frontend Guidance UI Recommendations**:
   - Continue sending free-form text on `POST /api/v1/guide` without forcing category selection.
   - When `orchestration_decision.action === 'request_external_research'` or `discovered_sources` is non-empty, render a clear *"Unverified / Live check needed"* badge distinct from verified `sources[]`.
