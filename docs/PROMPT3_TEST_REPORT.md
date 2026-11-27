# Haq (हक़) — Prompt 3 Verification & Test Report

**Date:** 2026-11-23  
**Repository:** `c:\Users\mridu\Documents\hack\hackathon--md` (branch `mridul`)

---

## 1. Automated Test Suite (`npm test`)

Command executed:
```bash
npm test
```
Runs `node --test` with `HAQ_DISABLE_LIVE_AI=true` across 7 test files (`tests/api.test.js`, `tests/privacy.test.js`, `tests/rag-validator.test.js`, `tests/safety.test.js`, `tests/workflows.test.js`, `tests/universal-platform.test.js`, `tests/prompt3-fixes-and-features.test.js`).

**Result (Observed):**
- **Total tests:** `33`
- **Passed:** `33`
- **Failed:** `0`
- **Skipped:** `0`
- **Duration:** `847.73ms` (exit code `0`)

**New Prompt 3 Regressions Verified (`tests/prompt3-fixes-and-features.test.js` — 8 test blocks):**
1. **BUG-01:** `translate` intent preserves target UI language (`en` <-> `hi`) across Hinglish/Hindi/English queries.
2. **BUG-02:** Generic `"Another State (outside UP)"` clarification resolves to `unverified_jurisdiction` with explicit uncertainty disclosure.
3. **BUG-03 & BUG-04:** `redactPII` labels 12-digit account numbers as `bank_account` before `aadhaar`, and redacts email, spaced `+91` phone numbers, PIN-coded addresses, and both English and Devanagari (`मेरा नाम ...`) self-introduced names.
4. **BUG-05:** Immediate physical danger in Patna, Bihar excludes UP-specific `1090` while retaining `112` and `181`.
5. **BUG-06:** Short follow-up queries during ongoing domestic violence sessions preserve `urgency: "urgent"` and non-empty `safety_strip`.
6. **BUG-07:** UP pension and multi-issue labour workflows emit zero `validation_warnings`, while `validateAndGroundGuidance()` still strips fabricated `SRC-FAKE-999` IDs.
7. **Gemini `safeParseModelJson`:** Parses raw JSON, Markdown code-fenced JSON, prose-wrapped JSON, and throws `SyntaxError` on non-JSON strings.
8. **BUG-08, BUG-13 & Prompt 3 REST Endpoints:** Malformed JSON on `POST /api/v1/guide` returns `400`; `GET /api/v1/directory?q=Reserve%20Bank` matches `source_name` and emits valid `service_type` values; `level=district` filters Lucknow entries; `GET /api/v1/sources` returns legislation sources with verification metadata; `POST /api/v1/checklist` returns tagged `source_specified`/`commonly_useful` items; `POST /api/v1/guide` validates all 3 `response_mode` values (`simple`, `detailed`, `quick_action`), rule-based `verification_summary.badges` (zero `%` metrics), `epistemic_breakdown`, and `document_checklist`; `POST /api/v1/draft` accepts `employerName`.

---

## 2. Frontend TypeScript & Production PWA Build

Command executed:
```bash
npm run build:frontend
```
Runs `tsc -b && vite build` inside `frontend/`.

**Result (Observed):**
- Exit code `0` (`tsc -b` + `vite build` completed in `2.21s`).
- Emitted `dist/index.html`, `dist/manifest.webmanifest`, `dist/registerSW.js`, `dist/sw.js`, `dist/workbox-9c191d2f.js`, and CSS/JS bundles (`19.90 kB` CSS, `391.15 kB` JS).

---

## 3. Live Gemini API Smoke Check

Executed `processCitizenGuidance` against live Gemini (`HAQ_DISABLE_LIVE_AI` unset) with a UP Lucknow pension query (`responseMode: "simple"`, `language: "en"`):

```json
{
  "status": "guidance_ready",
  "mode": "gemini_live",
  "response_mode": "simple",
  "sources_count": 2,
  "validation_warnings": [],
  "badge_codes": [
    "official_source_identified",
    "additional_info_needed",
    "human_assistance_recommended"
  ],
  "usage": {
    "totalCalls": 2,
    "liveSuccesses": 2,
    "failovers": 1,
    "failures": 0,
    "totalInputTokens": 6676,
    "totalOutputTokens": 1539,
    "lastModelUsed": "gemini-3.5-flash-lite"
  }
}
```
- Confirmed automatic failover to `gemini-3.5-flash-lite`, `0` failures, `0` validation warnings after adding the `SRC-*` vs `DIR-*` citation instruction, and rule-based verification badges.

---

## 4. Security, Git Hygiene & HTTP Server Checks

- **Bundle Secret Scan (`frontend/dist/assets/*`):** `0` matches for `GEMINI_API_KEY`, `AIza`, `AQ.Ab8`, or `DATABASE_URL`.
- **Git Ignore Verification:** `git check-ignore .env` returned `.env`.
- **Protected Unrelated File:** `halo.py` length verified at `0` bytes (untouched).
- **Live Express Static + REST HTTP Smoke:** Verified `GET /` (`200`), `GET /sw.js` (`200`), `GET /api/v1/health` (`200`), `GET /api/v1/sources` (`200`, `total: 41`), `GET /api/v1/directory?q=Reserve%20Bank` (`200`, `total: 1`), and `POST /api/v1/checklist` (`200`, `total: 5`).

---

## 5. Checks Not Completed / Known Verification Limits

- **Headless Browser DOM Dump (`chrome.exe --headless=new --dump-dom`):** Timed out (`exit: null`, `dom_length: 0`) under the local Windows sandbox environment, and Playwright is not installed in project dependencies; interactive React browser flows, mobile viewport clicks, and actual device Web Speech mic/TTS hardware were therefore **not tested interactively in a live browser UI** (only TypeScript compilation, Vite bundling, REST integration, and backend logic are verified).
- **PostgreSQL + `pgvector` Mode:** `DATABASE_URL` is unset in this environment; all runtime checks ran against the curated local JSON RAG store (41 sources, 29 contacts).
