# Haq (हक़) 2.0 — Part 3B Research & Evidence Frontend Test Report

**Report Date:** 2026-11-28  
**Branch:** `mridul`  
**Verification Scope:** Production TypeScript/Vite build, backend unit & integration tests, full 8-spec E2E regression (`node tests/e2e/run.mjs`), and live built-in Chrome verification (`http://localhost:4017` -> fixes -> `http://localhost:4018`) across `1280x860` desktop and `390x844` mobile.

---

## 1. Automated Verification Results (Post-Final Edit, `task-727`)

| Suite | Scope | Observed Result |
|---|---|---|
| **Backend Unit & Integration** | `npm test` (11 test files incl. `tests/haq-part3a-retrieval-engine.test.js`) | **57/57 passed** (`0` failed, `0` skipped, `2746.09 ms`) |
| **Frontend Build** | `npm run build:frontend` (`tsc -b && vite build`) | **PASSED** (`0` TS errors, `AdminApp-DOJ7X9Fs.js` `91.81 kB`, `index-DrAlhJqd.js`) |
| **API E2E Tiers 1–3** | `tier1-api-features`, `tier2-api-boundaries`, `tier3-api-combinations` | **3/3 specs passed** |
| **UI Contracts & Journeys** | `tier1-2-ui-contracts` (`13/13`), `tier3-4-ui-journeys` (`11/11` across `360..1440px` EN & HI, `0` audit warnings) | **2/2 specs passed** |
| **Part 1B Universal UI E2E** | `tests/e2e/specs/part1b-universal-frontend.e2e.mjs` | **9/9 passed** |
| **Part 2B Admin UI E2E** | `tests/e2e/specs/part2b-admin-knowledge.e2e.mjs` | **8/8 passed** |
| **Part 3B Research & Evidence E2E** | `tests/e2e/specs/part3b-research-evidence.e2e.mjs` | **7/7 passed** (All 8/8 E2E specs green) |

---

## 2. Phase 10 Scenario Verification Matrix (15/15 Scenarios)

| # | Scenario | Automated E2E + Live Browser Verification | Status |
|---|---|---|---|
| 1 | Simple question with one/few sources | Grounded RTI / citizen answer renders source metadata, excerpt, official URL, and collapsed `How we found this information` expanding cleanly (`E2E Test 1` + `:4017`) | **PASS** |
| 2 | Complex multi-source question | Scholarship + unpaid salary shows `5` jump pills under `What This May Mean`, multi-source citations, and excerpts (`E2E Test 2` + `:4017` + `:4018`) | **PASS** |
| 3 | Multi-issue question | Renders connected issue cards with word-wrapped `SourceRefTag` links (`E2E Test 3` + `:4018`) | **PASS** |
| 4 & 5 | Hindi & Hinglish questions | Hindi renders Devanagari headings + preserved English titles; Hinglish shows `Hinglish understood` badge (`E2E Test 4–5` + `:4017`) | **PASS** |
| 6 | Jurisdiction-specific question | Lucknow UP vs Bihar unverified state badges & UP-portal leak prevention verified (`Part 1B Test 6` + `Part 3B`) | **PASS** |
| 7 & 8 | Source excerpts, dates & original URL opening | Blockquotes, `Published:`, `Effective:`, `Verified: YYYY-MM-DD`, `Page 2`, and `target="_blank"` official links verified (`E2E Tests 1, 6` + `:4018`) | **PASS** |
| 9 | Conflicting-source state | Simulated `contradiction_report` with `conflicting_documents` displays `"Sources Appear Inconsistent — Confirm Officially"` and `Sources disagree` badge (`E2E Test 6–7`) | **PASS** |
| 10 | Outdated-document state | Live IPC 420 query renders `"Updated Law / Portal Transition Notice"` + BNS 2023 guidance (`E2E Test 6–7` + `:4017` + `:4018`) | **PASS** |
| 11 | Insufficient-evidence state | `insufficient_sources` renders honest limitation + DLSA `15100` referral (`E2E Test 6–7`) | **PASS** |
| 12 | External research failure | `external_research_report.provider_status: 'provider_error'` renders `"External Live Research Unavailable"` (`E2E Test 6–7`) | **PASS** |
| 13 & 14 | Long answers & mobile `360..1440px` layouts | All 7 viewports passed `auditPageA11yAndLayout` with `0` overflow; live `390x844` verified `375.2px <= 390px` and stacked headers (`:4018`) | **PASS** |
| 15 | Existing My Cases, Documents & Sources | `Sources` keeps `41 curated source(s)`, `Inspect Details` modal opens indexed passages, `My Cases` & `Documents` preserved (`E2E Test 8` + `:4017`) | **PASS** |

---

## 3. Issues Caught & Fixed During Browser Loop (`:4017` -> `:4018`)

1. **Mobile (`390x844`) Official Sources Header Overlap (`SourceEvidenceList.tsx`):** Changed card header row to `flex-col sm:flex-row` with `shrink-0` badge so `Verified: YYYY-MM-DD` never squeezes `<h3>` titles on `390px`. Verified stacked cleanly on `:4018`.
2. **Mid-Word Breaks in `SourceRefTag` Pills (`SourceRefTag.tsx`):** Restricted `break-all` strictly to URL strings (`/^https?:\/\//i`) and used `break-words` for human titles; `:4018` confirmed zero mid-word breaks.
3. **Raw ISO Timestamps & `v`-Prefix Glitches (`SourceEvidenceList.tsx`):** Normalized display dates to `YYYY-MM-DD` and prefixed `v` only on numeric versions (`^v\d+`); verified `Verified: 2026-11-23` cleanly on `:4018`.
4. **Cross-State Retrieval Leak & Over-Broad Info Notices (`GuidanceView.tsx`, `SourceEvidenceList.tsx`, `ResearchDetailsPanel.tsx`):** Scoped `structured_evidence` by requested jurisdiction/cited sources and filtered `severity: 'info'` publication-vs-effective notes out of `"Sources Appear Inconsistent"`; `:4018` confirmed 11 unrelated statutes no longer appear on IPC 420 queries and Bihar never shows UP portal text (`fcs.up.gov.in` / `UP Jan Sunwai`).

---

## 4. Honest Limitations

- Live Gemini external Google Search (`gemini_live`) remained disabled under `HAQ_DISABLE_LIVE_AI=true`; external research error/disabled UI states and explicit `conflicting_documents` scenarios were tested deterministically via backend contracts and CDP response fixtures.
- On the IPC 420 query, the backend still marks `SRC-HIST-IPC-1860` -> `SRC-UNI-BNS-2023-CORE` with `requires_human_review: true`, so `"Sources Appear Inconsistent"` renders alongside `"Updated Law / Portal Transition Notice"` with just that 1 transition item (accurate to backend metadata).
