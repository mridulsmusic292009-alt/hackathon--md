# Haq (हक़) — Prompt 4 Browser Validation, Accessibility & Test Report

**Date:** 2026-11-25  
**Repository:** `c:\Users\mridu\Documents\hack\hackathon--md` (branch `mridul`)  
**Browser Engine:** Real Headless Chromium via Direct Chrome DevTools Protocol (`tests/e2e/helpers/cdp.mjs`)  
**Companion Docs:** [UIUX_AUDIT.md](./UIUX_AUDIT.md) · [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) · [UIUX_IMPLEMENTATION_REPORT.md](./UIUX_IMPLEMENTATION_REPORT.md)

---

## 1. Executive Summary

| Verification Gate | Command | Result | Details |
|---|---|---|---|
| **Frontend TypeScript + PWA Build** | `npm run build:frontend` | **PASS (`0` exit)** | `tsc -b && vite build` in `6.95s`; `32.16 kB` CSS, `496.05 kB` JS, `dist/sw.js` & `manifest.webmanifest` emitted |
| **Backend & Workflow Unit/Integration Suite** | `npm test` | **PASS (`33/33`)** | 7 test suites, `0` failures (`2211ms`) |
| **API + Real-Browser CDP E2E Suite** | `node tests/e2e/run.mjs` | **PASS (`5/5` specs, `64/64` tests)** | Tiers 1–4 API & Chromium UI contracts, journeys, error states, and 84 viewport-screen audits (`~87s`) |
| **Live Gemini Browser Smoke Check** | Real Chromium -> `POST /api/v1/guide` (`liveAi: true`) | **PASS** | `ai_mode: "gemini_live"`, failover to `gemini-3.5-flash-lite`, `0` console/page errors, `0` contrast/layout warnings |
| **Bundle Secret & Repo Hygiene Scan** | `Select-String` on `frontend/dist/assets/*` | **PASS (`0` matches)** | Zero `GEMINI_API_KEY`, `AIza`, `AQ.Ab8`, or `DATABASE_URL` leaks; `.env` gitignored; `halo.py` = `0` bytes |

---

## 2. Automated Test Suite Breakdown

### 2.1 Node Unit & Integration Tests (`npm test` — `33/33` Passing)
- `tests/api.test.js` — Core `/api/v1/health`, `/guide`, `/draft`, `/directory` contracts & secret-leak prevention.
- `tests/privacy.test.js` — Strict-order PII redaction (`bank_account` before `aadhaar`, phone, PAN, IFSC, OTP, email, PIN-coded addresses, self-introduced Latin/Devanagari names).
- `tests/rag-validator.test.js` — Curated source schema (`41` in-force records) & stripping of fabricated `source_ids` and outcome guarantees.
- `tests/safety.test.js` — Immediate physical danger short-circuit in Hindi, Hinglish, and English + ongoing domestic violence `safety_strip`.
- `tests/workflows.test.js` — UP vs Central pension grievance/RTI distinction, ambiguous jurisdiction clarification, consumer CPA 2019, BNSS 2023 s.173, unsupported state honesty, placeholder-safe drafter.
- `tests/universal-platform.test.js` — Domains A–J multi-issue detection, child (`1098`), cyber (`1930`), elderly (`14567`), all 10 draft templates, directory & domains registry.
- `tests/prompt3-fixes-and-features.test.js` — `BUG-01`..`BUG-14` regression tests (`translate` intent, Outside-UP unverified resolution, non-UP `1090` exclusion, `safeParseModelJson`, `/sources`, `/checklist`, response modes).

### 2.2 End-to-End API & Real-Browser CDP Specs (`node tests/e2e/run.mjs` — `64/64` Passing)
1. **`tests/e2e/specs/tier1-api-features.e2e.mjs` (`20/20` passed, `914ms`):**
   - Full contract verification for `/health`, `/domains` (10 groups A–J), `/sources` (41 records + filters), `/checklist` (EN/HI), `/directory` (29 contacts + filters), `/guide` (safety routes, 3 response modes, PII redaction), and all **10 draft templates** in EN empty, HI empty, and EN populated states.
2. **`tests/e2e/specs/tier2-api-boundaries.e2e.mjs` (`12/12` passed, `752ms`):**
   - Message length boundaries (`1`, whitespace+1, `2`, `3000`, `3001`), malformed JSON (`400`), `>64kb` payload, session context bounds, `bypass_emergency_card`, Devanagari query search, and isolated `429` rate-limiter verification (`60 req/min`).
3. **`tests/e2e/specs/tier3-api-combinations.e2e.mjs` (`8/8` passed, `828ms`):**
   - Cross-endpoint referential integrity (`Guide -> Checklist -> Draft`, `Clarification -> UP -> Translate HI`, `Clarification -> Outside-UP -> Central Directory`, `Guide sources subset of /sources`, `Health == Domains == Sources == Directory`).
4. **`tests/e2e/specs/tier1-2-ui-contracts.e2e.mjs` (`13/13` passed, `20819ms`):**
   - `T1-UI-01`: Shell landmarks, `tel:112`, disclaimers, `html[lang]` sync, `data-text-scale`, `.high-contrast`.
   - `T1-UI-02..04`: Intake `<2` char & `maxLength=3000` guards, Guided Helper `intake_context` + Clear reset, Voice STT fallback (`absent`, `not-allowed`, mocked transcript confirm).
   - `T2-UI-05..06`: HTTP `500` error recovery + offline banner continuity; restricted `localStorage` `SecurityError` in-memory fallback.
   - `T2-UI-07`: `DraftModal` `Tab`/`Shift+Tab` focus trap, `Escape` close + return focus, overwrite `ConfirmDialog`, `.txt` download, and `500` retry.
   - `T2-UI-08..12`: `My Cases` 7 statuses/search/edit/timeline/reminders/reload/confirmed delete; `ChecklistView` zero file inputs + topic/language preservation; `DirectoryView` domain labels + Central vs State + recent chips + `500` retry; `SourcesView` 41 count + metadata vs summary + staleness badge; `SettingsView` `haq:prefs:v1` persistence + two-step `Delete All Local Device Data`.
5. **`tests/e2e/specs/tier3-4-ui-journeys.e2e.mjs` (`11/11` passed, `63561ms`):**
   - `T3-UI-01..04`: Full citizen lifecycle (`Home -> Guidance -> Save Case -> Linked Checklist -> Reload -> Resume -> Draft`), bilingual + `A++` + High Contrast across all 6 screens, Emergency Bypass + `safety_strip` (UP includes `1090`, Bihar excludes `1090`), Response Modes + `0%` fake confidence + TTS lifecycle.
   - `Tier 4 Matrix (HI & EN)`: All **7 viewports (`360, 390, 430, 768, 1024, 1366, 1440px`) × 6 screens** = **84 live DOM/a11y/contrast/overflow audits** -> **`0` failures, `0` warnings**.
   - `Tier 4 Journeys 1–7`: Real-browser EN & HI journeys across `390px`, `768px`, and `1440px`.
   - `Tier 4 Error & Unavailable States`: HTTP `500`, HTTP `503`, and `Network.emulateNetworkConditions(offline)` recovery in EN & HI while keeping `tel:112`, `181`, `1930`, and `15100` reachable.

---

## 3. Responsive & Accessibility Audit Matrix (`auditPageA11yAndLayout`)

Every screen in the Tier 4 matrix was programmatically checked in Chromium for:
1. **Zero Horizontal Overflow:** `document.documentElement.scrollWidth <= window.innerWidth` across `360, 390, 430, 768, 1024, 1366, 1440px`.
2. **Language Synchronization:** `<html lang="hi">` in Hindi mode and `<html lang="en">` in English mode.
3. **Form Labeling:** Zero visible `<input>`, `<select>`, or `<textarea>` elements without `<label for>`, `aria-label`, or `aria-labelledby`.
4. **Interactive Accessible Names:** Every visible `<button>`, `<a href>`, `[role="button"]`, and `[role="tab"]` has a non-empty computed accessible name.
5. **Mobile Tap Targets (`<=430px`):** Every standalone interactive control renders at `>=44px × 44px` (`0` undersized targets).
6. **Heading Hierarchy:** Sequential `h1 -> h2 -> h3` structure with `0` skipped heading levels.
7. **Emergency Reachability:** Visible `a[href="tel:112"]` present on every screen and error state.
8. **WCAG 2.2 AA Luminance Contrast:** Computed foreground/background sRGB/OKLCH alpha-composited contrast `>=4.5:1` for normal text and `>=3.0:1` for large text across Standard and High Contrast modes (`0` warnings).
9. **Sticky Header Focus Clearance (WCAG 2.4.11):** `html { scroll-padding-top: 8.5rem; }` prevents scrolled/focused elements from hiding behind the sticky `AccessibilityBar`.

---

## 4. Live Gemini Browser Verification

Executed against an ephemeral Express server with `.env` live credentials (`liveAi: true`) in headless Chromium (`1440×900`):

- **Synthetic Citizen Query (Zero Real PII):** `"My Uttar Pradesh old age pension has stopped for 5 months in Lucknow and the local office is not helping."`
- **Observed Telemetry (`/api/v1/health`):**
  - `ai_mode`: `"gemini_live"`
  - `token_usage`: `totalCalls: 2`, `liveSuccesses: 1`, `failovers: 1` (automatic failover from `gemini-3.5-flash` to `gemini-3.5-flash-lite`), `totalInputTokens: 6218`, `totalOutputTokens: 1555`
- **Browser Audit Result:** `audit_passed: true`, `audit_failures: []`, `audit_warnings: []`, `console_errors: []`, `page_errors: []`
- **Saved Screenshot:** `docs/screenshots/live-gemini-guidance-en-1440.png` (plus `docs/screenshots/live-gemini-draft-en-1440.png`)

---

## 5. Saved Visual Evidence Index (`docs/screenshots/`)

All **60 PNG screenshots** were generated from real Chromium renders:

- **Mobile (`390px`):** `tier4-{en|hi}-390-{home|cases|documents|directory|sources|settings}.png`, `journey1-2-guidance-en-390.png`, `journey1-guidance-hi-390.png`, `journey3-draft-{en|hi}-390.png`, `journey4-cases-en-390.png`, `journey5-docs-en-390.png`, `err-guide-503-en-390.png`, `err-offline-en-390.png`
- **Tablet (`768px`):** `tier4-{en|hi}-768-{home|cases|documents|directory|sources|settings}.png`, `journey1-guidance-{en|hi}-768.png`, `journey3-draft-en-768.png`, `journey6-{directory|sources}-en-768.png`
- **Desktop (`1440px`):** `tier4-{en|hi}-1440-{home|cases|documents|directory|sources|settings}.png`, `journey1-guidance-{en|hi}-1440.png`, `journey3-draft-{en|hi}-1440.png`, `journey6-{directory|sources}-en-1440.png`, `journey7-settings-hc-{en|hi}-1440.png`, `err-guide-503-hi-1440.png`, `live-gemini-guidance-en-1440.png`, `live-gemini-draft-en-1440.png`

---

## 6. Environment & Hardware Caveats

1. **Physical Audio Devices:** Headless Chromium has no physical microphone or speaker hardware. Browser STT/TTS error handling, state transitions, and UI controls were verified with deterministic `SpeechRecognition`/`speechSynthesis` mocks in `tier1-2-ui-contracts.e2e.mjs` and `tier3-4-ui-journeys.e2e.mjs`; physical voice dictation and audio output require manual confirmation on an audio-equipped device.
2. **Native Print Dialog:** `@media print` rules and `DraftModal`'s in-app print-safe view were verified, while the OS-native print/PDF dialog requires interactive desktop confirmation.
3. **Optional `pgvector` Backend:** `DATABASE_URL` is unset in this environment; all tests ran against the verified local JSON RAG store (`41` sources, `29` directory contacts).
