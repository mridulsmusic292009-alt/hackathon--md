# Haq (हक़) 2.0 — Part 1B Frontend Audit Report

**Audit Date:** 2026-11-28  
**Scope:** Complete inspection of `frontend/` source code, UI primitives, storage, speech adapter, API integration, responsive behavior (`360px`–`1440px`), and alignment against the Part 1A Universal Intelligence Backend (`backend/`).

---

## 1. Frontend Architecture & Component Inventory

| Layer | Files | Current Responsibility |
|---|---|---|
| **App Shell & State** | `frontend/src/App.tsx`, `frontend/src/main.tsx`, `frontend/src/index.css` | Manages active tab (`home`, `cases`, `documents`, `directory`, `sources`, `settings`), `UIPrefs` (`lang`, `highContrast`, `textScale`, `locationChoice`, `responseMode`), `sessionContext`, `AbortController`, online/offline banner, hero banner, clarification card, and footer. |
| **Navigation & A11y** | `frontend/src/components/AccessibilityBar.tsx`, `frontend/src/components/ui/NavItem.tsx` | Desktop 3-band civic header (GIGW utility strip `A+`/`A`/`A-`/`Contrast`, masthead + `112` button, navy primary nav bar + `15100` + `हिन्दी/English` toggle) + `<768px` mobile accessibility panel and bottom navigation bar. |
| **Problem Intake & Home Info** | `frontend/src/components/IntakeBar.tsx`, `frontend/src/components/HomeInfo.tsx` | Free-text `<Textarea maxLength={3000}>`, Web Speech STT (`Tap to Speak` + confirmation card), state/area `<Select>`, optional 4-field Guided Helper, 8 topic tiles (`HomeInfo`), 3-step explanation, emergency `112` card, and privacy disclosure. |
| **Guidance & Safety Output** | `frontend/src/components/GuidanceView.tsx`, `frontend/src/components/EmergencyBanner.tsx` | Immediate `role="alert"` emergency card (`112/181/1090/1098/1930/14567`), TTS playback (`Read Aloud / Pause / Resume / Stop`), `Simple / Detailed / Quick Action` tabs, epistemic breakdown, multi-issue cards, workflow steps with copyable scripts, follow-up bar, draft triggers, contacts, official sources, and mandatory limitation box. |
| **Drafting & Citizen Workspace** | `DraftModal.tsx`, `CasesView.tsx`, `ChecklistView.tsx`, `DirectoryView.tsx`, `SourcesView.tsx`, `SettingsView.tsx` | Local-only (`localStorage` + in-memory fallback) case management, timelines, reminders, no-upload document checklists, 10 editable placeholder drafts (`.txt`/print), searchable directory, curated source explorer, and settings + two-step local data wipe. |
| **API, Storage & Speech** | `frontend/src/api/client.ts`, `frontend/src/types.ts`, `frontend/src/storage/*.ts`, `frontend/src/speech/adapter.ts` | Fetch wrapper with `30s` timeout and localized errors (`HaqApiError`), `haq:*` storage helpers, and Web Speech STT/TTS adapter structured for future BHASHINI integration. |

---

## 2. Category-Dependent UI & Topic-Restriction Findings

1. **Homepage Hero Messaging & Metrics (`App.tsx`)**:
   - `<h1>` currently reads `"Haq · Citizen Rights Portal"` / `"हक़ · नागरिक अधिकार पोर्टल"` instead of an immediate, plain-language open prompt inviting any everyday problem.
   - The 6-card metrics strip highlights `"10 Citizen Domains"` (`"10 नागरिक क्षेत्र"`), communicating a fixed 10-category ceiling instead of open-ended all-India support.
   - The hero chip strip is labelled `"Trending Issues :"` with 5 legacy topics only.
2. **Topic-Centric Framing in `HomeInfo.tsx`**:
   - Section heading reads `"Common Citizen Issues — Browse by Topic"` (`"आम नागरिक समस्याएं — विषय के अनुसार चुनें"`), framing Haq as a fixed 8-category portal rather than presenting shortcuts as purely optional examples.
3. **Dead Category Code & Limited Intake Cues in `IntakeBar.tsx`**:
   - `IntakeBar.tsx` retains an unused `CATEGORIES` array (`showCategories = false` in `App.tsx`).
   - Placeholder and hints mention only a pension example and lack diverse open-ended/Hinglish/multi-issue quick-fill examples or a concise inline explanation of server privacy/PII redaction.
   - Location selector (`#haq-location-select` and `#settings-location`) only offers 4 options (`uttar_pradesh`, `central`, `auto`, `other_state`) instead of also exposing the backend's 37 canonical Indian States/UTs (`GET /api/v1/knowledge/jurisdictions`).
4. **"Pre-Verified Topic Packs" Limitation Copy (`GuidanceView.tsx`)**:
   - `status === 'insufficient_sources'` banner states *"This query falls outside Haq’s pre-verified topic packs"* (`"यह प्रश्न हक़ के पूर्व-सत्यापित विषय पैक के दायरे से बाहर है"`), directly contradicting universal open-ended retrieval.
5. **Preset-Only Checklist Topic Menu (`ChecklistView.tsx`)**:
   - `TOPICS` dropdown contains 8 fixed sub-issues and lacks a `"General / Any Other Problem"` (`general_other`) fallback option.
6. **Curated-Only Default in `SourcesView.tsx`**:
   - Calls `GET /api/v1/sources` without exposing filters for `include_universal=true` (`22` universal sources) or `include_historical=true` (`4` superseded statutes).

---

## 3. API Integration & Part 1A Gap Analysis

| Area | Backend Part 1A Output (`backend/`) | Frontend Gap (`frontend/`) |
|---|---|---|
| **Runtime Response Validation** | `orchestrator.js` + `validator.js` emit discriminated union (`emergency`, `needs_clarification`, `guidance_ready`, `unverified_jurisdiction`, `insufficient_sources`). | `client.ts` casts `await res.json() as GuideApiResponse` with zero runtime validation. |
| **Query Understanding** | Emits `query_understanding` (`user_intent`, `script_language`, `people_and_institutions`, `dates_and_circumstances`, `applicable_jurisdiction.local_tier`, `missing_information`, `connected_issues[]`, `needs_current_information`). | Not typed in `types.ts` and ignored in `GuidanceView.tsx` (only `detected_issues` is rendered). |
| **Clarification Flow** | `needs_clarification` returns `quick_options[]`; `missing_information[]` and `jurisdiction.level === 'unknown'` flag missing context. | `App.tsx` renders `quick_options` buttons only with no free-text reply box; `GuidanceView.tsx` does not display `missing_information` or inline jurisdiction quick-clarify controls. |
| **Orchestration & Discovery** | Emits `orchestration_decision`, `retrieved_passages[]`, `superseded_notices[]`, `conflict_warnings[]`, and `discovered_sources[]` (`verification_status: 'discovered_unverified'`). | Completely unrendered; users never see BNS/BNSS/BSA transition notices, passage excerpts, conflict warnings, or unverified `.gov.in` portal leads. |
| **Source Verification Honesty** | `sources[]` carry `effective_date`, `last_verified_at`, `issuing_authority`, `amendment_status`. | `GuidanceView.tsx` stamps every item in `data.sources` with `<StatusBadge tone="safe" label="Verified: ..." />` and `<SourceRefTag verified />` without checking grounded metadata, `amendment_status`, or `>180`-day staleness; non-UP Central-framework responses are mislabelled `"Verified: Central Government (India)"` without showing the detected state. |
| **Follow-Up Intent** | `engine.js` supports `explain_step`, `simpler`, `summarize`, `correct`, `add_detail`, `translate`. | `GuidanceView.tsx` hardcodes `'explain_step'` for every free-text follow-up submission. |

---

## 4. Hindi/English, Voice & Mobile Responsiveness Check

- **Hindi & English Typography Parity**: Recently fixed unlayered `html[lang="hi"] .text-xs` / `.text-sm` CSS overrides in `frontend/src/index.css`; `tier1-2-ui-contracts.e2e.mjs` confirms identical `fontSize` and `lineHeight` across `hi` and `en`. Explicit `A` / `A+` / `A++` (`100% / 112.5% / 125%`) and `.high-contrast` tokens work cleanly.
- **Voice Input & Read-Aloud**: `frontend/src/speech/adapter.ts` wraps `SpeechRecognition` / `webkitSpeechRecognition` (`hi-IN` / `en-IN`, non-blocking fallback notice, user confirmation card before submit) and `speechSynthesis` (`Play / Pause / Resume / Stop` with watchdog).
- **Mobile Responsiveness**: `AccessibilityBar`, `IntakeBar`, `GuidanceView`, `CasesView`, `ChecklistView`, `DirectoryView`, `SourcesView`, and `SettingsView` maintain `>=44px` touch targets and zero horizontal overflow across `360px`–`1440px`. All new Part 1B controls must preserve `min-h-[44px] min-w-[44px]` and strict `h1 -> h2 -> h3` heading order.

---

## 5. Baseline Build & Test Results (Pre-Part 1B Edits)

- **`npm test` (`HAQ_DISABLE_LIVE_AI=true`)**: **50/50 tests passing** across 9 backend/integration suites (including all 15 Part 1A scenarios in `tests/haq-part1a-universal-backend.test.js`).
- **`npm run build:frontend` (`tsc -b && vite build`)**: Exited `0` (`dist/assets/index-ldQ_BMw6.css` `41.64 kB`, `dist/assets/index-CeiumnMm.js` `528.01 kB`, `dist/sw.js` generated).
- **`node --test tests/e2e/specs/tier1-2-ui-contracts.e2e.mjs`**: **13/13 UI contract tests passing**.
