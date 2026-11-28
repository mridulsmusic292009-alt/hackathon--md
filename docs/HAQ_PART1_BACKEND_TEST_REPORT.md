# Haq (हक़) 2.0 — Part 1A Backend Test Report

**Last Updated:** 2026-11-28  
**Test Command:** `npm test` (`HAQ_DISABLE_LIVE_AI=true`) + API E2E Regression (`tier1-api-features.e2e.mjs`, `tier2-api-boundaries.e2e.mjs`, `tier3-api-combinations.e2e.mjs`)  
**New Suite:** `tests/haq-part1a-universal-backend.test.js`

---

## 1. Part 1A Coverage Matrix (All 15 Required Scenarios)

| # | Scenario | Test Verification | Result |
|---|---|---|---|
| 1 | **Unfamiliar subjects** | Cooperative housing society audit dispute -> valid `QueryUnderstandingSchema`, `people_and_institutions` includes `cooperative_or_society`, valid `OrchestrationDecisionSchema`, no topic rejection. | **PASS** |
| 2 | **Multiple connected problems** | Unpaid salary (3 months) + termination threat + landlord security deposit -> `connected_issues.length >= 3`, cites both `SRC-CEN-SAMADHAN-LABOUR` and `SRC-UNI-TENANCY-SECURITY-DEPOSIT`. | **PASS** |
| 3 | **Central & state jurisdiction** | UP pension (`uttar_pradesh`, `SRC-UP-SSPY-PENSION-01`) vs Central Income Tax `s.143(1)` (`central`, `SRC-UNI-INCOME-TAX-GRIEVANCE`). | **PASS** |
| 4 | **Missing jurisdiction** | Ambiguous pension -> `needs_clarification` (`pension_authority_type`); missing state on general query -> `missing_information` flags State/UT requirement. | **PASS** |
| 5 | **Hindi questions** | Devanagari landlord deposit query -> `script_language: 'hi'`, grounded `SRC-UNI-TENANCY-SECURITY-DEPOSIT`. | **PASS** |
| 6 | **Hinglish questions** | Romanized UPI fraud query -> `script_language: 'hinglish'`, `urgency: 'urgent'`, `SRC-CEN-CYBERCRIME-1930`. | **PASS** |
| 7 | **Insufficient information** | `"Help me"` -> `insufficient_sources`, `missing_information.length >= 1`, `human_referral.recommended: true`, action `return_limitation_notice` / `refer_human_authority`. | **PASS** |
| 8 | **Questions requiring current info** | *"What is the latest 2026 revised PPF interest rate and updated UP stamp duty circular today?"* -> `needs_current_information: true`, `action: 'request_external_research'`, `requires_external_research: true`, explicit uncertainty note, zero fabricated figures. | **PASS** |
| 9 | **Existing topic-pack questions** | Defective mobile phone refund -> `guidance_ready`, `SRC-CEN-CPA-2019-NCH`. | **PASS** |
| 10 | **Emergency scenarios** | Active physical violence with mocked failing Gemini -> deterministic safety router still short-circuits to `status: 'emergency'`, `mode: 'verified_static_emergency'`, `112`. | **PASS** |
| 11 | **Retrieval failures** | Custom `KnowledgeProvider` throwing error -> isolated into `decision.retrieval_errors`, healthy providers still supply sources cleanly. | **PASS** |
| 12 | **Invalid Gemini output** | Mock Gemini returning `{ broken_field: ... }` -> fails core payload check cleanly and fails over to `mode: 'local_fallback'` with verified `SRC-CEN-BNSS-2023-S173`. | **PASS** |
| 13 | **Gemini timeout** | Hanging mock client with `timeoutMs: 40` -> rejects cleanly with `/timed out/` within budget. | **PASS** |
| 14 | **Source-grounding failures** | Mock Gemini citing `SRC-FAKE-HALLUCINATED-999`, `SRC-HIST-IPC-1860`, and banned `"guaranteed win"` -> stripped by `validator.js` with `validation_warnings`. | **PASS** |
| 15 | **Backward compatibility & pluggable provider** | Runtime `registerKnowledgeProvider` (`custom_state_api_mock` for Drone Rules) retrieved without editing orchestrator; HTTP `POST /api/v1/guide` returns `200` with all legacy + Part 1A fields. | **PASS** |

---

## 2. Bugs Found & Fixed During Part 1A Testing

- **Partial/invalid Gemini JSON masking fallback mode:** `orchestrator.js` previously spread `{ ...fallbackCandidate, ...llmJson }` and stamped `mode: 'gemini_live'` before verifying that `llmJson` actually contained `problem_summary`, `what_this_means`, and `workflow_steps[]`. Added `hasCoreGeminiPayload` guard so malformed or partial Gemini outputs accurately fail over to `mode: 'local_fallback'`.

---

## 3. Aggregate Verification Totals

- **`npm test` (9 unit/integration suites):** **50/50 tests passed, 0 failed**.
- **API E2E Regression (`tier1`–`tier3`):** **40/40 subtests passed, 0 failed**.
- **Live Gemini note:** Executed with `HAQ_DISABLE_LIVE_AI=true` and mocked Gemini failure/timeout/hallucination adapters for deterministic verification (live Gemini API calls were not run without verifying live quota/network availability).
