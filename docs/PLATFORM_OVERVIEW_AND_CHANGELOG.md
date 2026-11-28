# Haq (हक़) — Platform Changelog & Current Manifest

**Last Updated:** 2026-11-28  
**Repository:** `c:\Users\mridu\Documents\hack\hackathon--md` (branch `mridul`)  
**Product Identity:** Haq (हक़) is a voice-first, multilingual Indian citizen assistance and legal-navigation platform. **It is NOT an AI lawyer, law firm, police authority, or court**—it explains verified public rights, government schemes, portals, and practical next steps while protecting user privacy and routing urgent/complex cases to qualified human help.

---

## Haq 2.0 Part 2B Changelog — Knowledge Management Admin Frontend

1. **Isolated Internal Admin Console (`/admin`, `frontend/src/admin/*`, `frontend/src/main.tsx`):**
   - Added lazy-loaded `AdminApp` strictly at `/admin` (`dist/assets/AdminApp-*.js`), leaving public citizen `/` routes, navigation, and bundle untouched.
   - Integrated directly with backend `requireAdminAuth` (`HAQ_ADMIN_TOKEN` bearer authentication), handling `503` disabled-server states, `401` rejections, and tab-scoped `sessionStorage` cleanup with zero fake authentication.
2. **Six Operational Management Sections:**
   - **Overview (`OverviewSection.tsx`):** Real backend metrics (`total_sources`, `total_documents`, processed count, awaiting review, failed jobs, outdated/amendment count, last sync, jurisdiction snapshot, recent version changes) and `ConfirmDialog`-gated due monitoring trigger.
   - **Source Registry & Source Details (`SourcesSection.tsx`):** Search, filters, pagination, responsive desktop table / mobile cards, Add/Edit source modal, Activate/Deactivate & Manual Sync confirmations, SSRF/official-domain validation feedback, and Source Details drawer (original URL, authority metadata, associated docs, job history, changes, errors).
   - **Document Library & Version History (`DocumentsSection.tsx`):** Search, pagination, and 8-axis filtering (Central Govt, State, District, Department, Subject, Document Type, Processing Status, Verification Status); Document Details clearly separates Original Official Source provenance from Machine-Extracted Text and renders archived historical versions.
   - **Ingestion Monitor (`JobsSection.tsx`):** Job history, counts, failure error summaries, job inspection modal, failed job retry (`POST /jobs/:jobId/retry`), manual ingestion trigger (`POST /ingest/:sourceId`), and due monitor runner (`POST /monitor/run`).
   - **Knowledge Coverage (`CoverageSection.tsx`):** Central + 28 States + 8 UTs + District coverage matrix distinguishing registered/ingested/processed/awaiting-review/unassessed states with zero misleading `100%` coverage claims.
   - **Admin Settings (`SettingsSection.tsx`):** Auth status, runtime backend health, security guardrail summary, and Sign Out.
3. **Part 2B Verification & Docs:**
   - Created [HAQ_PART2_FRONTEND_AUDIT.md](./HAQ_PART2_FRONTEND_AUDIT.md), [HAQ_PART2_ADMIN_DASHBOARD.md](./HAQ_PART2_ADMIN_DASHBOARD.md), [HAQ_PART2_FRONTEND_IMPLEMENTATION.md](./HAQ_PART2_FRONTEND_IMPLEMENTATION.md), and [HAQ_PART2_FRONTEND_TEST_REPORT.md](./HAQ_PART2_FRONTEND_TEST_REPORT.md).
   - Added [part2b-admin-knowledge.e2e.mjs](../tests/e2e/specs/part2b-admin-knowledge.e2e.mjs) covering auth gating, source management, `v1 -> v2` versioning, job failures/retry, All-India coverage, public route isolation, and `390px`–`1440px` responsiveness (`7/7` E2E specs passing).

---

## Haq 2.0 Part 2A Changelog — Universal Knowledge Collection Backend

- Added universal knowledge collection backend under `backend/src/collection/` (`sourceRegistry.js`, `extractors.js`, `quality.js`, `storage.js`, `pipeline.js`, `security.js`) plus `legal-knowledge/db/schema.sql` (`collection_sources`, `collection_documents`, `collection_document_versions`, `collection_ingestion_jobs`).
- Implemented 20-field Zod `CollectionSourceSchema`, 6-tier `SOURCE_RELIABILITY_CLASSES`, 5 `DOCUMENT_STAGES`, and Central -> Uttar Pradesh -> Lucknow (`COL-UP-LKO-NIC`) jurisdiction seeding.
- Built 12-step idempotent `ingestFromSource()` with 8 format extractors (`html`, `pdf`, `text`, `json`, `csv`, `xml`, `api`, `dataset`), anti-bot refusal, scanned PDF + pluggable `ocrAdapter`, 11 quality checks across 9 lifecycle statuses, and permanent historical version snapshots (`awaiting_review` safety rule).
- Added SSRF/URL/MIME/size/timeout guards (`validateSafeSourceUrl`, `safeFetchResource`), `SourceMonitor` retry/backoff/404-deactivation, and `HAQ_ADMIN_TOKEN`-protected `/api/v1/admin/collection/*` routes (`backend/src/routes/adminCollection.js`).
- Added deterministic 18-scenario suite (`tests/haq-part2a-knowledge-collection.test.js`) and Part 2A engineering documentation (`docs/HAQ_PART2_*.md`).

---

## Haq 2.0 Part 1A Changelog — Universal Intelligence Backend

1. **Extensible Knowledge Contracts & Pluggable Providers (`backend/src/knowledge/contracts.js`, `backend/src/knowledge/providers.js`):**
   - Formalized Zod contracts for `SourceMetadata`, `KnowledgeSource`, `JurisdictionContext`, `EvidenceReference`, `QueryUnderstanding`, `RetrievalRequest`, `RetrievalResult`, `OrchestrationDecision`, and `KnowledgeProvider`.
   - Wrapped existing curated packs (`legacy_curated_packs`), universal hybrid index (`universal_hybrid_index`), and Part 2 external hook (`external_research_hook`) as modular `KnowledgeProvider` instances supporting runtime registration.
2. **Universal Query Understanding & Central Orchestrator (`backend/src/understanding/universalQueryUnderstanding.js`, `backend/src/orchestration/universalOrchestrator.js`):**
   - Extracts user intent, entities, people/institutions, dates/circumstances, jurisdiction, missing info, open-ended `connected_issues`, urgency, required knowledge/evidence, and `needs_current_information` with zero fixed topic enum.
   - Added 7-action `OrchestrationDecision` with `Promise.allSettled` provider fault isolation and core Gemini payload failover verification in `orchestrator.js`.
   - Configurable Gemini timeout/retry controls (`GEMINI_TIMEOUT_MS`, `GEMINI_MAX_RETRIES`) and `withTimeout()` protection in `backend/src/ai/gemini.js`.
3. **Part 1A Deliverables & Verification:**
   - Created [HAQ_PART1_BACKEND_AUDIT.md](./HAQ_PART1_BACKEND_AUDIT.md), [HAQ_PART1_BACKEND_ARCHITECTURE.md](./HAQ_PART1_BACKEND_ARCHITECTURE.md), [HAQ_PART1_BACKEND_MIGRATION.md](./HAQ_PART1_BACKEND_MIGRATION.md), and [HAQ_PART1_BACKEND_TEST_REPORT.md](./HAQ_PART1_BACKEND_TEST_REPORT.md).
   - Added [haq-part1a-universal-backend.test.js](../tests/haq-part1a-universal-backend.test.js) covering all 15 Part 1A scenarios (`50/50` passing across 9 suites in `npm test`; `40/40` API E2E subtests passing).

---

## Prompt 5 Changelog — Universal Knowledge & Retrieval Engine (v3)

1. **Universal Source Registry & All-India Coverage (`backend/src/knowledge/registry.js`, `legal-knowledge/registry/jurisdictions_india.json`, `legal-knowledge/universal/`):**
   - Absorbed all `41` curated baseline sources alongside `22` new universal citizen-assistance sources (`SRC-UNI-*`: BNS 2023, BSA 2023 s.63, India Code & e-Gazette, myScheme, Tenancy/Security Deposit, Property Sale Deed vs GPA/Mutation, Government Notices/DIN, Income Tax, GST, Passport Seva, Parivahan/e-Challan, ECI Voter ID, RERA, Cheque Bounce NI s.138, eCourts/Lok Adalat, Gram Panchayat/eGramSwaraj, Municipal/RBD Act 1969, RailMadad `139`, Sanchar Saathi CEIR/TAFCOP/Chakshu, FSSAI, Tele-MANAS `14416`, Maternity Benefit/PMMVY) and `4` historical/superseded records (`SRC-HIST-*`: IPC 1860, CrPC 1973, IEA 1872, e-Daakhil) — **67 total registry records**.
   - Tracked **Central + 28 Indian States + 8 Union Territories (`37` canonical codes)** plus 5 local institutional tiers without ever marking unverified states as verified.
2. **Extensible Knowledge Ingestion & Continuous Updates (`backend/src/knowledge/ingestion.js`, `legal-knowledge/ingestion/feeds.json`, `backend/scripts/sync-knowledge.js`):**
   - Built 4 connectors (`structured_dataset`, `permitted_web_page`, `downloadable_document`, `manual_registration`) with HTTPS official-domain allowlist, `robots.txt` permission checks, anti-bot/CAPTCHA abort guards, SHA-256 content-hash diffing, `version_history[]`, supersession detection, and automated conflict flagging.
   - Enforced strict unverified status (`ingested_unverified` / `discovered_unverified`) on all newly imported or externally discovered records.
3. **Dynamic Hybrid RAG, External Discovery & BNS/BNSS/BSA Reliability (`backend/src/knowledge/retriever.js`, `discovery.js`, `coverage.js`, `understanding/engine.js`, `ai/gemini.js`, `orchestrator.js`, `fallback.js`, `validator.js`, `verification.js`):**
   - Replaced rigid 10-domain enum constraints with open-ended query profiling (`extractOpenEndedQueryProfile`), hybrid BM25 + semantic/trigram + authority + jurisdiction + freshness ranking, passage-level citations (`retrieved_passages[]`), superseded-law translation notices (`superseded_notices[]`, `historical_law_updated` badge), and official `.gov.in`/`.nic.in` external discovery (`discovered_sources[]`).
   - Added `/api/v1/knowledge/*` REST endpoints (`sources`, `jurisdictions`, `coverage`, `search`, `discover`, `ingest/run`, `ingest/status`, `conflicts`).
4. **Documentation & Verification Deliverables:**
   - Created [UNIVERSAL_KNOWLEDGE_ARCHITECTURE.md](./UNIVERSAL_KNOWLEDGE_ARCHITECTURE.md), [SOURCE_INGESTION_STRATEGY.md](./SOURCE_INGESTION_STRATEGY.md), [KNOWLEDGE_COVERAGE_REPORT.md](./KNOWLEDGE_COVERAGE_REPORT.md), [RETRIEVAL_EVALUATION.md](./RETRIEVAL_EVALUATION.md), and [UNIVERSAL_KNOWLEDGE_MIGRATION.md](./UNIVERSAL_KNOWLEDGE_MIGRATION.md).
   - Added `tests/universal-knowledge-engine.test.js` (`6` comprehensive suites), bringing `npm test` to **39/39 passing** across 8 suites while keeping all **40/40 API E2E tests** green.

---

## Prompt 4 Changelog — Complete UI/UX Redesign, Civic Design System & Live Browser Validation

1. **Comprehensive UI/UX Audit & Design System ([UIUX_AUDIT.md](./UIUX_AUDIT.md), [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)):**
   - Audited 49 live Chromium states and resolved 54 deduplicated usability, contrast, keyboard focus, and responsive layout defects (`AUD-*`).
   - Created a dignified Indian public-service token architecture in `frontend/src/index.css` (warm ivory `#FAF8F4`, slate-navy `#14213D`, burnt terracotta `#9A3412`, emerald `#166534`, crimson `#B91C1C`) with paired `.high-contrast` ink/surface tokens, `100% / 112.5% / 125%` root scaling, `scroll-padding-top: 8.5rem` (WCAG 2.4.11), universal `:focus-visible` outlines, `prefers-reduced-motion`, and `@media print` rules—strictly avoiding official government emblems, seals, or tricolour headers.
   - Built 15 reusable primitives in `frontend/src/components/ui/` (`Button`, `IconButton`, `Card`, `PageHeader`, `StatusBadge`, `AlertBanner`, `InfoPanel`, `FormField`, `Input`, `Select`, `Textarea`, `Modal`, `ConfirmDialog`, `Tabs`, `NavItem`, `TimelineItem`, `ChecklistRow`, `SourceRefTag`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `SuccessBanner`, `Tooltip`).
2. **Full 8-Screen Redesign & Shell Upgrade ([UIUX_IMPLEMENTATION_REPORT.md](./UIUX_IMPLEMENTATION_REPORT.md)):**
   - Redesigned `AccessibilityBar` (two-tier desktop header + accessible `<768px` mobile drawer `haq-mobile-nav` + persistent `tel:112`), `IntakeBar`, `GuidanceView`, `EmergencyBanner`, `DraftModal` (focus trap, `.txt` download, overwrite `ConfirmDialog`, `[PLACEHOLDER]` detector, print-safe view), `CasesView` (7 statuses, search/filter, inline edit, `ConfirmDialog` deletes), `ChecklistView` (readiness progress bar, zero file inputs, single-request batched bilingual sync), `DirectoryView` (`Central Only` toggle, recent chips), `SourcesView` (metadata vs plain-language summary separation), and `SettingsView` (`haq:prefs:v1` persistence, system health, two-step local wipe).
3. **Real-Browser CDP E2E Suite ([UIUX_TEST_REPORT.md](./UIUX_TEST_REPORT.md)):**
   - Added `tests/e2e/run.mjs` driving headless Chromium over WebSocket CDP across **5 specs (`64/64` tests)** covering all 7 viewports (`360, 390, 430, 768, 1024, 1366, 1440px`) × 6 screens in Hindi and English (`0` overflow or contrast warnings), Journeys 1–7, HTTP `500`/`503`/offline recovery, live Gemini synthetic guidance, and **60 saved screenshots** in `docs/screenshots/`.

---

## Prompt 3 Changelog — Deep Debugging, Reliability & Citizen Workspace

Building on Prompt 1 (core UP/Central RAG + safety foundation) and Prompt 2 (Domains A–J multi-issue expansion):

1. **Bug Fixes & Production Hardening ([PROMPT3_AUDIT_REPORT.md](./PROMPT3_AUDIT_REPORT.md)):**
   - Added `translate` follow-up intent + `forcePreferred` language preservation on Hindi <-> English toggling.
   - Resolved generic `"Another State (outside UP)"` clarification replies to explicit `unverified_jurisdiction`.
   - Fixed PII redactor rule ordering (`bank_account` before `aadhaar`) and added redaction for email, spaced phone numbers, PIN-coded addresses, and Latin/Devanagari self-introduced names.
   - Fixed emergency jurisdiction inference so non-UP emergencies exclude UP-only `1090`, expanded Hinglish threat stem matching (`jaan se maarne`), and preserved ongoing domestic-violence `safety_strip` alerts across follow-up turns.
   - Added `mergeVerifiedJurisdictionSources()` plus explicit `SRC-*` citation instruction, eliminating live Gemini validation warnings on verified guidance.
   - Wired `GEMINI_FALLBACK_MODEL`, exported brace-safe `safeParseModelJson()`, moved token accounting post-parse, added HTTP `400` malformed JSON handling, and added `pgPool.on('error')`.
   - Upgraded `client.ts` with `30s` timeouts, `AbortController` cancellation, and live `online`/`offline` banner; fixed `DraftModal` error/retry/Escape/clipboard fallback/overwrite guard/employer fields; fixed `IntakeBar` unmount STT cleanup and reset sync; fixed high-contrast semantic CSS tokens.

2. **New Citizen Features & Navigation ([PROMPT3_FEATURES.md](./PROMPT3_FEATURES.md)):**
   - Unified 6-tab navigation: **Home**, **My Cases** (with live due/overdue reminder count), **Documents**, **Directory**, **Sources**, **Settings**.
   - **My Cases & Action Timeline:** Browser-local storage (`localStorage` + in-memory fallback, zero server chat persistence) with status workflow, step tracking, docket numbers, follow-up notes, and provenance labels (`official_source_verified` vs `haq_guidance` vs `citizen_entry`) + confirmed **Delete All Local Data**.
   - **Documents & Evidence Checklist (`POST /api/v1/checklist`):** Issue- and case-linked checklists distinguishing `source_specified` vs `commonly_useful` items, zero file uploads.
   - **Guided Intake Helper:** Non-blocking optional intake details toggle without restricting open problem descriptions.
   - **3 Response Modes & Rule-Based Verification:** Switch seamlessly between `Simple Explanation`, `Detailed Guidance`, and `Quick Action Plan`, with rule-based verification badges and *What is grounded / Depends on facts / Needs local verification* (no fake AI `%`).
   - **Official Source Explorer (`GET /api/v1/sources`):** Search/filter all `41` sources by category, jurisdiction, and domain with `>180`-day staleness flags.
   - **Smart Follow-Up Reminders, Enhanced TTS (`Play / Pause / Resume / Stop`) & Smart Directory (`Emergency Helplines`, `Recently Viewed`, level/domain filters, `service_type` badges).**

---

## Prompt 2 Summary (Domains A–J & Multi-Issue Platform)

- Expanded curated knowledge base from 16 to **41 sources** (`27` Central in `legal-knowledge/sources/central.json`, `14` UP/Lucknow in `legal-knowledge/sources/uttar_pradesh.json`) and **29 directory contacts** (`legal-knowledge/directory/contacts.json`).
- Covered Domains A–J (`family_safety`, `police_criminal`, `schemes_benefits`, `employment_labour`, `land_property`, `education`, `consumer_finance`, `public_services`, `health_welfare`, `general_other`) via `legal-knowledge/registry/domains.json` and `states.json`.
- Expanded reviewable drafts in `backend/src/workflows/drafter.js` to **10 placeholder-marked templates** with `fields_to_confirm[]`.

---

## Current Verification Snapshot (Part 2A + Part 2B)
- **Automated Unit & Integration Tests (`npm test`):** **54/54** passing across 10 suites (`tests/api.test.js`, `tests/privacy.test.js`, `tests/rag-validator.test.js`, `tests/safety.test.js`, `tests/workflows.test.js`, `tests/universal-platform.test.js`, `tests/prompt3-fixes-and-features.test.js`, `tests/universal-knowledge-engine.test.js`, `tests/haq-part1a-universal-backend.test.js`, `tests/haq-part2a-knowledge-collection.test.js`).
- **Real-Browser CDP & API E2E Suite (`node tests/e2e/run.mjs`):** **7/7** specs passing across API tiers 1–3, UI contracts (`13/13`), UI journeys (`11/11` across `360–1440px` EN & HI with `0` overflow/contrast warnings), Part 1B Universal Frontend (`9/9`), and Part 2B Admin Knowledge Frontend (`8/8`).
- **Frontend Production Build (`npm run build:frontend`):** TypeScript check (`tsc -b`) + Vite PWA bundle (`vite build`) exited `0` with code-split lazy `/admin` bundle (`dist/assets/AdminApp-*.js`).
- **Remaining Operational Limits:** Live external `.gov.in` crawling depends on outbound network/DNS availability and portal `robots.txt`; `DATABASE_URL` falls back cleanly to local JSON when unset; admin authentication uses single-token `HAQ_ADMIN_TOKEN`.
