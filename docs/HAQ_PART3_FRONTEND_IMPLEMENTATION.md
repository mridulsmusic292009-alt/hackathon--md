# Haq (हक़) 2.0 — Part 3B Frontend Implementation Report

**Last Updated:** 2026-11-28  
**Scope:** Implementation of the Part 3B Advanced Research & Evidence experience integrated into Haq's existing citizen guidance portal without breaking Part 1 flows or exposing Part 2 admin controls.

---

## 1. Files Created & Updated

- **`frontend/src/types.ts`:** Added `RelevanceInfo`, `StructuredEvidence` (16-field contract), `RetrievalPlan`, `ContradictionItem`, `FreshnessWarning`, `ContradictionReport`, `ExternalResearchReport`, and `RetrievalSearchResponse`; extended `GuidanceResponse`.
- **`frontend/src/api/client.ts`:** Updated `validateGuideApiResponse()` to validate/sanitize Part 3A additive fields (`structured_evidence`, `retrieval_plan`, `contradiction_report`, `external_research_report`, `sanitization_warnings`) and added `searchRetrievalEvidence()` (`POST /api/v1/retrieval/search`).
- **`frontend/src/components/SourceEvidenceList.tsx` (New):** Renders merged grounded sources + 16-field evidence passages, clean `YYYY-MM-DD` dates, plain-language verification explanations, optional surrounding passage context, and unverified/historical/conflicting states.
- **`frontend/src/components/ResearchDetailsPanel.tsx` (New):** Collapsed-by-default `"How we found this information"` (`"हमने यह जानकारी कैसे खोज़ी"`) expandable `<InfoPanel>` listing completed research steps, consulted sources matching displayed sources, considered jurisdiction, external search status, and contradiction/freshness status.
- **`frontend/src/components/GuidanceView.tsx`:**
  - Enforces jurisdiction scoping (`scopedStructuredEvidence` & `sanitizedRightsAndOptions`) so unverified non-UP states (e.g., Bihar) never inherit UP portal suggestions from raw retriever hits or cross-state text.
  - Adds multi-source jump links below `What This May Mean`, page hints on inline `SourceRefTag` citations, honest conflict/outdated/external-unavailable/no-source banners, and reads conflict cautions during TTS playback.
- **`frontend/src/components/SourcesView.tsx`:** Preserves the default `41 curated source(s)` experience and adds an **Inspect Details** modal displaying full metadata, original URL link, plain-language summary, and on-demand `POST /api/v1/retrieval/search` passages.
- **`frontend/src/components/ui/SourceRefTag.tsx`:** Uses `break-words` on readable titles and `break-all` only on URLs, preventing mid-word pill wrapping across mobile and desktop viewports.
- **`frontend/src/App.tsx`:** Uses a concise, truthful synchronous loading message during `POST /api/v1/guide`.
- **`tests/e2e/specs/part3b-research-evidence.e2e.mjs` & `tests/e2e/run.mjs`:** Added and registered the 7-test Part 3B CDP browser E2E suite.

---

## 2. Preserved Part 1 & Part 2 Guarantees

- Existing public workspace tabs (`Home`, `My Cases`, `Documents`, `Services`, `Help & Sources`, `Settings`), Draft generation, clarifiers, bilingual Hindi/English toggle, `A/A+/A++`, High Contrast, Web Speech STT/TTS, and Part 2 `/admin` console remain fully preserved and regression-tested (`8/8` E2E specs passing).
