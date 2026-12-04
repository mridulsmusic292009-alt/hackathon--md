# HAQ 2.0 Part 6B — Multilingual Experience UX

## Objective
Support Indian citizens across multiple languages and scripts (English, Hindi, Hinglish, and additional regional Indian languages supported by the backend) without translating away official legal citations or misleading users about interface localization completeness.

## What Was Implemented
1. **Honest Language Tier Presentation (`frontend/src/components/SettingsView.tsx`, `frontend/src/components/CoverageView.tsx`)**:
   - Consumes `GET /api/v1/expansion/languages` (`fetchExpansionLanguages()` in `frontend/src/api/client.ts`).
   - Clearly distinguishes the two real platform tiers reported by `backend/src/expansion/multilingualEngine.js`:
     - **Full Verified UI (3)**: English (`en`), Hindi (`hi`), and Hinglish (`hinglish`).
     - **Query-Assisted / Cross-Lingual Retrieval (7)**: Marathi (`mr`), Bengali (`bn`), Tamil (`ta`), Telugu (`te`), Gujarati (`gu`), Kannada (`kn`), and Punjabi (`pa`).
   - Displays the backend's honest note rather than claiming complete all-language UI parity.

2. **Regional Script & Hinglish Query Support (`frontend/src/components/IntakeBar.tsx`, `frontend/src/components/AccessibilityBar.tsx`)**:
   - Citizens can submit queries in English, Hindi (Devanagari), Hinglish (Romanized Hindi), or supported regional Indian languages via the open-ended textarea without changing language settings first.
   - When non-Devanagari Indic scripts (`[\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0933]`) or unambiguous Marathi markers (`माझ्या`, `माझे`, `माझा`, `माझी`, `अर्जाची`, `तपासायची`, `आहे`, `नाही`, `मला`, `कसे`, `करायचे`) are typed in `IntakeBar.tsx`, an immediate notice explains that Haq applies cross-lingual query assistance while keeping interface chrome in Hindi/English and preserving official statute/portal titles intact.
   - Verified `English` <-> `हिन्दी` toggle preserves `document.documentElement.lang` (`en` / `hi`), strict bilingual localization with zero English leaks in Hindi mode, and stable `h1` font sizing (`data-text-scale` invariant across language toggles).

## Verification
- Automated E2E (`tests/e2e/specs/part6b-expansion-readiness.e2e.mjs` Test 2 & Test 5): Verified Marathi, Bengali, Hindi, and Hinglish submissions, cross-lingual hint display, strict English/Hindi localization, and preserved official source titles/URLs.
- Live Chromium checks (`http://localhost:4021` & `http://localhost:4023`): Confirmed Hinglish pension query resolves into full 4-part structured guidance (`Official Sources` preserved), Bengali and Marathi inputs trigger the cross-lingual notice immediately, and UI language switching works cleanly.
