# Haq (हक़) 2.0 — Part 3B Frontend Project Understanding

**Date:** 2026-11-28  
**Scope:** Full pre-implementation inspection of Haq's existing React/TypeScript frontend, Part 1/2/3 backend APIs, UI primitives, privacy/auth guarantees, responsive & accessibility rules, and baseline test suite before building the Part 3B Advanced Research & Evidence Frontend.

---

## 1. Existing Frontend Architecture & Reusable Building Blocks

| Layer | Files Inspected | Reuse & Preservation Plan |
|---|---|---|
| **Routing & Shell** | `frontend/src/main.tsx`, `App.tsx`, `AccessibilityBar.tsx` | Public citizen routes (`Home`, `My Cases`, `Documents`, `Services`, `Help & Sources`, `Settings`) live in `App.tsx`. Admin `/admin` route is lazy-loaded cleanly in `main.tsx`. Zero duplicate nav tabs needed. |
| **Intake & Follow-Up** | `IntakeBar.tsx`, `App.tsx` | Open-ended Hindi, English, Hinglish text + Web Speech STT, optional examples, jurisdiction selector (37 canonical codes), inline privacy notice, and clarifying question flow (`quick_options` + custom reply). Preserved intact. |
| **Guidance & Answer Display** | `GuidanceView.tsx` | Already supports multi-issue cards (`combinedIssues`), `What This May Mean`, `What To Do First`, `Rights & Options`, `Recommended Next Steps` (copy script + drafts), verified contacts (`15100` DLSA, `112`), `Official Sources`, `discovered_sources` kept separate, TTS Read Aloud, `A/A+/A++`, High Contrast. |
| **Source & Document Views** | `SourcesView.tsx`, `ChecklistView.tsx`, `CasesView.tsx`, `DraftModal.tsx` | `SourcesView.tsx` lists 41 curated sources by default (`+universal` / `+historical` toggles). Needs an inline **Inspect Details** modal with passage lookup (`POST /api/v1/retrieval/search`), without altering the default `41 curated source(s)` view. |
| **UI Primitives** | `frontend/src/components/ui/*` | `Card`, `AlertBanner`, `InfoPanel` (supports `collapsible` + `defaultOpen`), `StatusBadge`, `SourceRefTag`, `Modal`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `Button` are directly reusable. |
| **Design System** | `frontend/src/index.css` | Light ivory surface (`#FAF7F2`), navy header (`#0F2F5F`), saffron (`#C2410C`), safe green (`#137333`), warn amber (`#92400E`), danger crimson (`#B42318`), operational teal (`#0F766E`), and `.high-contrast` overrides. |

---

## 2. Verified Backend API Contracts (Part 1 + Part 2 + Part 3A)

### A. Primary Citizen Guidance (`POST /api/v1/guide`)
`backend/src/workflows/orchestrator.js` already attaches Part 3A fields additively on `GuidanceResponse`:
- `structured_evidence?: StructuredEvidence[]`: Full 16-field Part 3A citations (`evidence_id`, `document_id`, `source_id`, `document_title`, `issuing_authority`, `original_url`, `relevant_passage`, `page_number`, `section_or_heading`, `publication_date`, `effective_date`, `retrieval_date`, `jurisdiction`, `verification_status`, `document_version`, `relevance_info`, `context_before`, `context_after`).
- `retrieval_plan?: RetrievalPlan`: `primary_query`, `sub_queries[]`, `metadata_filters`, `multi_source_required`, `requires_external_research`, `external_research_reason`.
- `contradiction_report?: ContradictionReport`: `has_contradictions`, `has_outdated_documents`, `contradictions[]` (`conflicting_documents`, `superseded_document`, `potentially_outdated`, `effective_vs_publication_mismatch`, `draft_vs_final`, `jurisdiction_mismatch`, `historical_vs_current`), `freshness_warnings[]`.
- `external_research_report?: ExternalResearchReport`: `provider_status` (`live_search_ok` | `live_search_disabled` | `provider_unavailable` | `provider_error`), `used_live_search`, `discovered_sources[]`, `rejected_sources_count`, `warnings[]`, `retrieved_at`.
- `sanitization_warnings?: string[]`: Prompt-injection / HTML sanitization notices.

### B. Part 3A Retrieval Endpoints (`backend/src/routes/api.js`)
- `POST /api/v1/retrieval/search`: Supports full metadata filtering (`jurisdiction_codes`, `state`, `district`, `government_level`, `issuing_authority`, `department`, `doc_type`, `publication_date_from/to`, `effective_date_from/to`, `active_status`, `include_historical`, `include_unverified`, `strict_jurisdiction`) and returns `{ query, total, page, page_size, total_pages, cache_hit, evidence, validation, contradiction_report, sanitization_warnings }`.
- `POST /api/v1/retrieval/research`: Decomposes multi-source queries via `RetrievalPlanner` and runs optional SSRF/allowlist-guarded external research.
- `GET /api/v1/retrieval/evaluate`: Returns retrieval benchmark metrics (offline evaluation endpoint).

---

## 3. Gap Analysis & Backend Dependency Constraints

1. **Non-Streaming Synchronous `/api/v1/guide` Contract:**
   - The backend exposes a single request/response `POST /api/v1/guide` endpoint (no Server-Sent Events or WebSocket streaming of intermediate retrieval steps).
   - **Honest Design Decision:** While the request is in flight, the UI displays one truthful loading state (*"Understanding your problem and checking official sources..."*). Once the response returns, the completed research stages (`retrieval_plan`, `retrieval_metadata`, `contradiction_report`, `external_research_report`) are summarized honestly inside a collapsed-by-default `"How we found this information"` section.
2. **TypeScript & Runtime Validation Gaps:**
   - `frontend/src/types.ts` and `frontend/src/api/client.ts` validate `evidence_references` and `retrieved_passages`, but do not yet type or validate Part 3A fields (`structured_evidence`, `retrieval_plan`, `contradiction_report`, `external_research_report`, `sanitization_warnings`) or expose `searchRetrievalEvidence()`.
3. **Citizen UI Presentation Gaps:**
   - `GuidanceView.tsx` currently renders `data.sources` without merging 16-field `structured_evidence` (`page_number`, `publication_date`, `document_version`, `verification_status` plain-language explanation, surrounding context).
   - No explicit contradiction comparison panel for `contradiction_report.contradictions`, nor dedicated external-research-unavailable disclosure for `external_research_report.provider_status`, nor collapsed `"How we found this information"` research trace, nor `SourcesView` source-detail + passage-lookup modal.

---

## 4. Baseline Health & Privacy Guarantees Verified

- **`npm test` (`HAQ_DISABLE_LIVE_AI=true`):** **57/57 passing** across all 11 test files (including `tests/haq-part3a-retrieval-engine.test.js`).
- **Privacy & Safety:** Zero server chat persistence, PII redaction before external AI calls, deterministic immediate safety routing (`112`, `181`, `1098`, `1930`, `14567`), and strict separation of internal `/admin` routes (`HAQ_ADMIN_TOKEN`).
