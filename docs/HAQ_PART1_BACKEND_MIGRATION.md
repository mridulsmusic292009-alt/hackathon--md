# Haq (हक़) 2.0 — Part 1A Migration Report

**Last Updated:** 2026-11-28  
**Migration Scope:** Transitioning from inline topic-coupled orchestration to modular Part 1A Query Understanding, Pluggable Knowledge Providers, and Central Orchestration without breaking existing consumers.

---

## 1. Backward Compatibility Strategy

- **No files under `frontend/` were modified.** Existing UI flows (`IntakeBar`, `GuidanceView`, `CasesView`, `ChecklistView`, `DirectoryView`, `SourcesView`, `SettingsView`) continue calling the exact same `/api/v1/*` endpoints with identical request/response invariants.
- **No curated knowledge deleted.** All 41 records in `central.json` + `uttar_pradesh.json`, 22 records in `sources_index.json`, 4 historical records in `historical_sources.json`, and 29 directory contacts in `contacts.json` remain active.
- **Old topic packs preserved as a reusable `KnowledgeProvider`:** `legacyCuratedPackProvider` (`backend/src/knowledge/providers.js`) wraps `retrieveSources()` cleanly behind `KnowledgeProvider`, participating alongside `universalCollectionProvider` in `orchestrateKnowledgeRetrieval()`.
- **Domain tags downgraded to optional hints:** `QueryUnderstandingSchema` uses open `string` fields (`subject`, `domain_hint`, `sub_issue`) instead of fixed enums, so unfamiliar subjects pass validation cleanly.

---

## 2. File-by-File Migration Summary

| File | Action | Purpose |
|---|---|---|
| `backend/src/knowledge/contracts.js` | **Created** | Defines Zod schemas & validators for all 9 Part 1A contracts (`SourceMetadata`, `KnowledgeSource`, `JurisdictionContext`, `EvidenceReference`, `QueryUnderstanding`, `RetrievalRequest`, `RetrievalResult`, `OrchestrationDecision`, `KnowledgeProvider`). |
| `backend/src/knowledge/providers.js` | **Created** | Wraps legacy packs (`legacy_curated_packs`), universal index (`universal_hybrid_index`), and Part 2 research hook (`external_research_hook`) with runtime `registerKnowledgeProvider()`. |
| `backend/src/understanding/universalQueryUnderstanding.js` | **Created** | Extracts intent, entities, people/institutions, dates/circumstances, jurisdiction, missing info, connected issues, urgency, required evidence, `needs_current_information`, and suggested next action. |
| `backend/src/orchestration/universalOrchestrator.js` | **Created** | Central orchestrator deciding between the 7 supported actions, fanning out across providers with `Promise.allSettled` failure isolation. |
| `backend/src/understanding/engine.js` | **Updated** | Attaches `understanding` (`QueryUnderstanding`) onto `analyzeProblem()` output while preserving legacy fields. |
| `backend/src/workflows/orchestrator.js` | **Updated** | Delegates retrieval & orchestration to `orchestrateKnowledgeRetrieval()`, validates `llmJson` core fields before accepting live Gemini output, and attaches `query_understanding`, `orchestration_decision`, and `evidence_references`. |
| `backend/src/config.js` & `backend/src/ai/gemini.js` | **Updated** | Adds `GEMINI_TIMEOUT_MS` & `GEMINI_MAX_RETRIES`, `withTimeout()` race guard, explicit retrieved-fact vs explanation separation in system prompt, and `clientOverride` for deterministic timeout tests. |
| `backend/src/rag/validator.js` | **Updated** | Permits additive Part 1A fields in `GuidanceResponseSchema`. |
| `tests/haq-part1a-universal-backend.test.js` & `package.json` | **Created / Updated** | Adds 15-scenario Part 1A test suite to `npm test`. |

---

## 3. Part 2 Boundary (Not Started)

Per Part 1A scope, full external web-research pipelines and automated scraping/ingestion expansion belong to Part 2. Part 1A provides the `KnowledgeProvider` interface and `external_research_hook` contract so Part 2 providers can register via `registerKnowledgeProvider()` without rewriting the orchestrator.
