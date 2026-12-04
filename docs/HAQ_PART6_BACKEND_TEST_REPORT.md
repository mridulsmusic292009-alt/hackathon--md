# HAQ 2.0 — Part 6A Backend Test Report

**Part 6A Test Suite:** `tests/haq-part6a-expansion-readiness.test.js`  
**Integrated Regression (`npm test`):** All 14 test suites (`Parts 1A–6A`) + API E2E (`tier1`, `tier2`, `tier3`)  
**Environment:** `HAQ_DISABLE_LIVE_AI=true`

---

## 1. Part 6A Test Coverage

- **`Part 6A (A)` (`19.66 ms`):** Canonical `<jurisdiction>:<tier>` IDs, overlapping jurisdiction resolution chain, All-India 37-jurisdiction report (`pan_india_fully_verified: false`), state package non-auto-verification (`awaiting_verification`), pluggable state knowledge provider, `KnowledgeMaintenanceEngine` version comparison (`changed_webpage_not_auto_law_change: true`), separate `publication_date`/`effective_date`, and auditable re-verification queue. **PASS**
- **`Part 6A (B)` (`2054.44 ms`):** 10+ language support, Bengali/Tamil/Marathi Unicode script detection, cross-lingual retrieval query bridge (`source_title_preserved: true`), per-language benchmark evaluation, failing BHASHINI -> `typed_input` fallback (`voice_recording_stored: false`), compact low-bandwidth pagination (`cache_policy: 'public_safe_only'`), 24-scenario `runSystemWideEvaluation()` (24/24 pass), and `/api/v1/expansion/*` REST auth/cache checks. **PASS**

---

## 2. Full Integrated Regression Counts

- **`npm test`:** **64/64 passed** across all 14 suites (`3673.84 ms`), 0 failed, 0 skipped.
- **API E2E (`tier1`, `tier2`, `tier3`):** Re-verified in final check below.
