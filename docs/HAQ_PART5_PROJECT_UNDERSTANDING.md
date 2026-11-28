# HAQ 2.0 — Part 5A Project Understanding & Pre-Implementation Audit

**Date:** 2026-11-28  
**Scope:** Complete codebase audit across Parts 1–4 prior to building Part 5A (Citizen Action Centre — Backend).

---

## 1. Existing Implementation (Verified Against Code)

- **Parts 1–4 Backend (`backend/src/`):**
  - `understanding/` & `orchestration/universalOrchestrator.js`: Open-ended multilingual query understanding + 7-action orchestrator.
  - `collection/`: Part 2A 20-field source registry, 8 format extractors + OCR gate, 19-field versioned docs, SSRF & `HAQ_ADMIN_TOKEN` protection.
  - `retrieval/`: Part 3A hybrid semantic + exact keyword search, metadata filters, jurisdiction-precedence guard, passage/PDF page extractor, 16-field `StructuredEvidenceSchema`, contradiction/freshness analyzer, prompt-injection sanitizer, bounded `ExternalResearchProvider`, and `RetrievalEvaluator`.
  - `reasoning/`: Part 4A situation analysis, 9-tier jurisdiction applicability, 6-tier evidence-to-claim mapping, 8-part generic `buildReliableDecision()`, credential-safe clarifications, 5-outcome qualitative `assessReliability()` (zero `%`), and post-LLM `enforceSafetyAndRoleGuard()`.
- **Existing Action-Related Utilities:**
  - `backend/src/workflows/checklist.js`: `buildDocumentChecklist()` maps sub-issues/domains to bilingual EN/HI items separating `source_specified` vs `commonly_useful`.
  - `backend/src/workflows/drafter.js`: `generateDocumentDraft()` exposes 10 reviewable templates (`SUPPORTED_DRAFT_TYPES`), `is_draft_only: true`, placeholder substitution, and `submission_instructions`.
  - `legal-knowledge/directory/contacts.json` + `backend/src/rag/store.js` (`getDirectory()`): 29 verified Central, UP, and Lucknow directory entries.
  - `frontend/src/storage/casesStore.ts`: Browser-side `localStorage` (`cases:v1`) storing client-only cases on the frontend.

---

## 2. Existing Features That Can Be Extended

- `buildDocumentChecklist()` -> Extend into case-linked document checklist & metadata tracker (adding `requirement_type`, `validity_or_date_note`, `status`, `user_note`, and explicit non-binary retention notice).
- `generateDocumentDraft()` -> Extend via `prepareCitizenDraft()` adding friendly draft aliases (`general_application`, `rti_application`, `consumer_complaint`, `grievance_letter`, `employment_representation`), resolved source metadata (`getSourceById`), unfilled `missing_details[]`, `submitted_externally: false`, `is_legal_advice: false`, and case reference linking.
- `getUniversalRegistryEntries()` & `createHybridRetriever()` -> Reuse for honest government scheme discovery & eligibility assessment (`doc_type: 'scheme'`).
- `getDirectory()` -> Reuse for categorized verified authority discovery (Central + UP priority, unverified disclosure for other states).
- Part 4 `decision_plan.ordered_next_steps` & `workflow_steps` -> Reuse directly to generate editable Action Plans.

---

## 3. Missing Functionality Required for Part 5A

1. **Backend Multi-Case Management:** Currently cases live only in browser `localStorage`; there is no backend case store supporting the 9 Part 5A case statuses, multi-issue case tagging, or server-side owner isolation.
2. **Action Plan State Management:** No backend lifecycle to instantiate ordered steps from Part 4 guidance, edit steps, manually mark complete/reopen without auto-resolving cases or falsely claiming external submission.
3. **Case-Linked Document Checklist Metadata & Missing-Doc Query:** No endpoint to attach checklists, toggle availability metadata, record safe notes, or query missing documents without binary upload risks.
4. **Scheme Eligibility Evaluator:** No dedicated service extracting scheme criteria, required documents, application links, and conservative eligibility outcomes (`potentially_eligible`, `additional_information_required`, `not_enough_evidence_to_determine`, `apparently_not_eligible`).
5. **Reminders Engine:** No backend reminder engine distinguishing citizen-selected follow-up dates from verified official deadlines (requiring a verified `source_id`).

---

## 4. Data and API Architecture

- Modular backend package under `backend/src/actionCentre/` (`caseManager.js`, `draftEngine.js`, `schemeAssistance.js`, `authorityDiscovery.js`, `reminders.js`).
- Mounted at `/api/v1/action-centre/*` via `backend/src/routes/actionCentre.js`.
- Future-ready Postgres tables (`citizen_cases`, `citizen_case_reminders`) appended to `legal-knowledge/db/schema.sql` using `CREATE TABLE IF NOT EXISTS`.
- Existing `/api/v1/draft`, `/api/v1/checklist`, `/api/v1/directory`, `/api/v1/guide` remain 100% unchanged for backward compatibility.

---

## 5. Privacy and Security Risks & Mitigations

- **Authentication Gap (Important Dependency):** Haq currently has no multi-user OAuth/OIDC citizen login system. Part 5A will **NOT** introduce fake authentication; instead, it enforces owner-scoped session isolation via opaque `x-citizen-token` / `Authorization: Bearer <token>` (minimum 16 characters, hashed via SHA-256 into `owner_key` so raw tokens are never stored or logged, HTTP `401` on missing/short tokens, HTTP `404` on cross-owner access).
- **Sensitive Upload Risk:** Because encrypted per-user binary blob storage does not exist, Part 5A implements checklist & document metadata tracking only (`upload_supported: false`, `retention_policy: 'ephemeral_session_only'`) rather than unsafe file uploads.
- **Credential & Logging Safety:** Rejects requests asking for Aadhaar/PAN/bank/OTP via `containsSensitiveCredentialRequest()` and never logs case bodies, notes, or citizen tokens.

---

## 6. Part 5 Implementation Plan & Verified Baseline

- **Observed Baseline (`npm test`):** **60/60 passed** across all 12 unit/integration suites (`3071.57 ms`), 0 failures.
- Build `backend/src/actionCentre/*`, mount `/api/v1/action-centre/*`, verify with 16 deterministic tests in `tests/haq-part5a-action-centre.test.js`, full `npm test`, API E2E (`tier1`, `tier2`, `tier3`), and 9 Part 5 docs.
