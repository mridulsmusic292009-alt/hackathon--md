# HAQ 2.0 — Part 3A Project Understanding & Pre-Implementation Audit

**Date:** 2026-11-28  
**Scope:** Full repository audit prior to designing and implementing HAQ 2.0 Part 3A (Advanced Retrieval & Research Engine — Backend).

---

## 1. Actual Architecture

- **Backend (`backend/`):** Node.js ESM (`"type": "module"`), Express (`backend/server.js`), Zod validation, PostgreSQL optional (`pg`), Google GenAI SDK (`@google/genai`), `helmet`, `cors`, `express-rate-limit` (60 req/min on `/api/`), `64kb` JSON limit, redacted request logging.
- **Routing (`backend/src/routes/`):**
  - `api.js`: Citizen-facing endpoints (`/health`, `/domains`, `/sources`, `/checklist`, `/guide`, `/draft`, `/directory`) and Universal Knowledge endpoints (`/knowledge/sources`, `/knowledge/jurisdictions`, `/knowledge/coverage`, `/knowledge/search`, `/knowledge/discover`, `/knowledge/ingest/run`, `/knowledge/ingest/status`, `/knowledge/conflicts`).
  - `adminCollection.js`: `HAQ_ADMIN_TOKEN`-protected Part 2A endpoints mounted at `/api/v1/admin/collection` (`/sources`, `/documents`, `/documents/:documentId/versions`, `/ingest/:sourceId`, `/monitor/run`, `/jobs/:jobId/retry`, `/jobs`, `/coverage`).
- **Frontend (`frontend/`):** React + TypeScript + Vite SPA communicating via `frontend/src/api/client.ts` and `frontend/src/types.ts` (NOT modified in Part 3A).

---

## 2. Existing Capabilities

- Multilingual query intake (Devanagari Hindi, Hinglish, English) via `backend/src/understanding/engine.js` and `universalQueryUnderstanding.js`.
- Deterministic emergency and safety router (`backend/src/safety/router.js`) prioritizing immediate danger (112/181/1090/1098/1930/14567) before AI questionnaires.
- Strict PII redaction (`backend/src/privacy/redactor.js`) stripping Aadhaar, phones, PAN, IFSC, bank accounts, OTPs, emails, addresses, and names prior to external LLM calls.
- Curated knowledge base: 10 citizen domains, 41 curated sources, 29 verified directory contacts, 10 document draft templates, and `universal/sources_index.json` + `historical_sources.json`.

---

## 3. Verified Part 1 Functionality

- `UniversalQueryUnderstanding` extracts extensible issues, entities, institutions, dates, jurisdiction context, missing information, urgency, and required evidence without closed topic-pack enums.
- `universalOrchestrator.js` implements all 7 canonical actions (`answer_with_verified_info`, `search_existing_rag`, `search_multiple_collections`, `ask_clarifying_question`, `request_external_research`, `refer_human_authority`, `return_limitation_notice`) and pluggable `KnowledgeProvider` contracts (`contracts.js`, `providers.js`).
- `validateAndGroundGuidance()` (`backend/src/rag/validator.js`) strips unverified/fabricated `source_ids`, blocks legal outcome guarantees or lawyer impersonation, and attaches mandatory disclaimers.

---

## 4. Verified Part 2 Functionality

- `backend/src/collection/sourceRegistry.js`: 20-field `CollectionSourceSchema`, 8 source types, 6 access methods, 6 reliability classes, 5 document stages (`enacted_final` vs `draft_or_proposed`, etc.), All-India jurisdiction validation, Central -> UP -> Lucknow seed priority (`COL-UP-LKO-NIC`).
- `backend/src/collection/extractors.js`: 8 format extractors (`html`, `pdf`, `text`, `json`, `csv`, `xml`, `api`, `dataset`), anti-bot/CAPTCHA refusal, scanned PDF + pluggable `ocrAdapter` gate.
- `backend/src/collection/quality.js` & `storage.js`: 11 quality checks across 9 lifecycle statuses, 19-field `CollectionDocumentSchema`, duplicate-hash skip, permanent `documentVersions` archiving, diff computation, and strict `awaiting_review` non-auto-verification.
- `backend/src/collection/pipeline.js` & `security.js`: 12-step idempotent pipeline, `SourceMonitor` with exponential backoff and `404`/`410` deactivation, SSRF/DNS/MIME/size guards, and `HAQ_ADMIN_TOKEN` enforcement.

---

## 5. Existing RAG & Retrieval Limitations

1. **Part 2 -> Part 3 Storage Isolation:** `adminCollection.js` creates a private `new CollectionStorage()` that is not exposed via a `KnowledgeProvider`, preventing collected documents from participating in retrieval.
2. **Flat Single-Query Retrieval:** `backend/src/knowledge/retriever.js` uses fixed weights (`0.45` lexical / `0.25` semantic), lacks exact legal-identifier matching (section numbers, notification numbers, dates), lacks full metadata filters (department, publication/effective date range, authority class), lacks caching & pagination, and returns only 1 passage per source without surrounding context or PDF page numbers.
3. **No Multi-Source Query Decomposition:** Multi-authority queries (e.g., rejected scholarship requiring scheme rules + eligibility + appeal + grievance) are not planned into sub-queries.
4. **Basic External Research Controls:** `discovery.js` lacks bounded concurrency, timeout/cost tracking, explicit `provider_unavailable`/`live_search_disabled` reporting, and per-lead SSRF/robots verification.
5. **Missing Prompt-Injection & Full Evidence Validation:** Retrieved text enters Gemini prompts without explicit untrusted-data framing or prompt-injection neutralization; `EvidenceReferenceSchema` has 10 fields instead of the full 16-field evidence contract.
6. **Limited Contradiction & Evaluation Tooling:** Conflict detection relies solely on static pairs in `getConflictsForSourceIds()`; no measurable evaluation benchmark exists for recall, precision, MRR, jurisdiction accuracy, freshness, citation accuracy, or unsupported claim rate.

---

## 6. Data Storage Structure

- Static & registry JSON files under `legal-knowledge/` (`sources/`, `directory/`, `registry/`, `universal/`, `ingestion/`).
- PostgreSQL DDL in `legal-knowledge/db/schema.sql` (`legal_sources`, `service_directory`, `universal_sources`, `universal_jurisdictions`, `source_ingestion_jobs`, `source_conflicts`, `collection_sources`, `collection_documents`, `collection_document_versions`, `collection_ingestion_jobs`).
- Optional local snapshot persistence in `CollectionStorage` (`collection_state.json`).

---

## 7. API Dependencies

- `frontend/src/api/client.ts`, `frontend/src/types.ts`, and `frontend/src/components/GuidanceView.tsx` depend on `/api/v1/health`, `/domains`, `/sources`, `/checklist`, `/guide`, `/draft`, and `/directory`, and render `sources`, `retrieved_passages`, `evidence_references`, `discovered_sources`, `superseded_notices`, and `conflict_warnings`.
- Baseline API E2E tests enforce `sources_count: 41`, `domains_count: 10`, `directory_count: 29`, unfiltered `/api/v1/sources` `total: 41`, `universal_knowledge.retrieval_engine`, and `60 req/min` rate limits.

---

## 8. Security & Privacy Considerations

- Stateless citizen sessions (no chat transcript persistence).
- Strict pre-AI PII redaction.
- Admin endpoints require constant-time `HAQ_ADMIN_TOKEN`.
- SSRF, private IP, credential URL, dangerous MIME, and size guards on ingestion.
- Part 3A must additionally defend against **prompt injection** and malicious directives inside retrieved web pages or indexed documents, treating retrieved content strictly as untrusted data.

---

## 9. Technical Debt

- Live PostgreSQL (`DATABASE_URL`) and external OCR binary are unconfigured in the local environment; storage gracefully degrades to in-memory/file state with `dbErrors` logging.
- Legacy `retriever.js` mixes scoring, synonym expansion, and supersession rules in one function rather than modular `RetrievalPlanner`, `HybridRetriever`, `PassageRetriever`, `EvidenceValidator`, and `RetrievalEvaluator` contracts.

---

## 10. Part 3 Implementation Plan & Baseline Tests

- **Baseline `npm test` (observed before any Part 3A code edits):** **54/54 passed** across all 10 unit/integration suites (`1858.32 ms`), 0 failures.
- **Baseline E2E (`tier1`, `tier2`, `tier3`):** 40/40 suite verification running alongside code audit.
- **Implementation Plan Summary:**
  1. Export shared `getDefaultCollectionStorage()` and add `collected_documents_index` provider.
  2. Build modular Part 3A engine under `backend/src/retrieval/` (`contracts.js`, `planner.js`, `hybridSearch.js`, `passageRetriever.js`, `evidenceEngine.js`, `externalResearch.js`, `evaluator.js`).
  3. Integrate into `universalOrchestrator.js`, `workflows/orchestrator.js`, `rag/validator.js`, `ai/gemini.js`, and expose `/api/v1/retrieval/{search,research,evaluate}` in `routes/api.js`.
  4. Verify with 20 deterministic scenarios in `tests/haq-part3a-retrieval-engine.test.js`, regression suites, and 6 Part 3 docs + changelog/API reference updates.
