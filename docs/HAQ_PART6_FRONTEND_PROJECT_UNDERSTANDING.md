# HAQ 2.0 — Part 6B Frontend Project Understanding

## 1. Existing Frontend Architecture (Parts 1–5)
- **Navigation & Shell (`App.tsx`, `AccessibilityBar.tsx`)**:
  - 6 top-level tabs (`home`, `cases`, `documents`, `directory`, `sources`, `settings`), desktop/mobile bars, bilingual switcher (`hi` / `en`), text scaling (`A` / `A+` / `A++`), High Contrast, and browser-local wipe (`clearAllHaqLocalData`).
- **Home & Problem Submission (`IntakeBar.tsx`, `HomeInfo.tsx`, `GuidanceView.tsx`)**:
  - Open natural-language input with `Your State / Area` selector (static `INDIA_JURISDICTIONS`), Web Speech STT/TTS (`frontend/src/speech/adapter.ts`), 7-section situational guidance, qualitative reliability badges, claim-to-source links, and emergency `tel:112` safety strip.
- **Citizen Action Centre (`CasesView.tsx`, `ChecklistView.tsx`, `DraftWorkspace.tsx`, `DraftModal.tsx`, `DirectoryView.tsx`, `SchemeDiscoveryView.tsx`)**:
  - Browser-local case timeline, manual progress, reminders, non-upload checklists, non-submitted draft generator/editor, honest scheme discovery, and verified Central/UP directory.
- **Sources & Settings (`SourcesView.tsx`, `SettingsView.tsx`)**:
  - Curated 41-source explorer with modal passage lookup and user preferences persisted in `haq:prefs:v1`.

## 2. Verified Part 6A Backend Endpoints (`/api/v1/expansion/*`)
Audited in `backend/src/routes/expansion.js` and `backend/src/expansion/*.js` (`npm test` passing `64/64`):
- `GET /api/v1/expansion/jurisdictions?page=&page_size=&compact=` (`Cache-Control: public, max-age=300`) — low-bandwidth paginated All-India 37-jurisdiction registry with `cache_policy: 'public_safe_only'`.
- `GET /api/v1/expansion/coverage` (`public, max-age=300`) — honest coverage report (`pan_india_fully_verified: false`, `verified_jurisdictions_count`, `total_tracked_jurisdictions`, per-state `status`, `verified_sources_count`, `collected_unverified_count`, `directory_contacts_count`, `supported_subjects[]`, `official_portal_url`).
- `GET /api/v1/expansion/languages` (`public, max-age=300`) — 10 languages grouped into `full_verified` (EN, HI, Hinglish) and `retrieval_assisted` (Marathi, Bengali, Tamil, Telugu, Gujarati, Kannada, Punjabi) with explicit `honest_note`.
- `GET /api/v1/expansion/voice/capabilities` (`public, max-age=300`) — adapter status (`browser_web_speech`, `bhashini_ulca`, `typed_fallback.always_available: true`, `stores_voice_recordings: false`).

## 3. Gaps Identified & Part 6B Integration Plan
1. **All-India District & Local Authority Selection**: Add searchable/clearable optional District and Local Authority tier fields under State selection in `IntakeBar.tsx` + honest state-level coverage pill (without GPS/location permission).
2. **Multilingual Transparency & Script Detection**: Show `full_verified` vs `retrieval_assisted` language capability matrix in `SettingsView.tsx` and `CoverageView.tsx`, plus a gentle cross-lingual hint in `IntakeBar.tsx` when Indic regional scripts are entered.
3. **Voice Fallback Clarity**: Expose `"Switch to typing"` directly during listening/confirmation, no-recording-storage notice in `IntakeBar.tsx`, and live speech/BHASHINI adapter capability view in `SettingsView.tsx`.
4. **Low-Bandwidth Optimization**: Lazy-split secondary tabs and modals in `App.tsx` via `React.lazy()` + `<Suspense>`, add a strictly public-only in-memory TTL cache in `client.ts` (never caching private cases/drafts), and paginate `SourcesView.tsx` and `CoverageView.tsx`.
5. **Transparent Coverage Dashboard**: Add a `Coverage & Languages` tab inside `Help & Sources` (`SourcesView.tsx` -> `CoverageView.tsx`) driven strictly by `/api/v1/expansion/coverage`, `/jurisdictions`, and `/languages`.
