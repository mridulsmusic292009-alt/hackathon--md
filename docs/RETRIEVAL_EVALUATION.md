# Haq (हक़) — Retrieval Evaluation Report

**Last Updated:** 2026-11-28  
**Test Suite:** `tests/universal-knowledge-engine.test.js` + existing 7 unit suites (`npm test`) + API E2E Suites (`tier1..tier3-api-*.e2e.mjs`)  
**Execution Mode:** Deterministic offline evaluation (`HAQ_DISABLE_LIVE_AI=true`) + Live Browser HTTP Verification (`http://localhost:4011`)

---

## 1. Evaluation Dimensions & Observed Results

| Evaluation Dimension | Test Scenarios Verified | Observed Result |
|---|---|---|
| **Open-Ended Everyday Queries** | Landlord refusing security deposit; Income Tax show-cause notice; Sale deed vs GPA property document; How to file RTI; Cheque bounce s.138; Gram Panchayat drain delay. | **Passed (6/6)** — all returned `guidance_ready` with exact `SRC-UNI-*` / `SRC-CEN-*` citations and passage excerpts (`retrieved_passages[]`). |
| **Multi-Topic Cross-Document Retrieval** | Stuck Passport police verification + wrong Parivahan traffic e-Challan in one query; Unpaid salary + termination threat; UPI fraud + bank refusal; UP certificate delay + bribery. | **Passed** — retrieves and cites multiple independent official sources (`SRC-UNI-PASSPORT-SEVA` + `SRC-UNI-PARIVAHAN-TRANSPORT`, etc.) without collapsing issues. |
| **Superseded / Outdated Law Handling (1 July 2024)** | Query citing `CrPC 154`, `IPC 420`, and `Section 65B Evidence Act`. | **Passed** — emits `superseded_notices` for `SRC-HIST-IPC-1860`, `SRC-HIST-CRPC-1973`, `SRC-HIST-IEA-1872`, sets `historical_law_updated` badge, cites active BNS/BNSS/BSA replacements, and strips all `SRC-HIST-*` IDs from active `sources[]`. |
| **Staleness & Conflicting Sources** | Source >180 days old (`last_verified_at: 2024-01-01`); conflicting Passport URL registered via `ingestManualSource`. | **Passed** — `source_recheck_advised` badge triggers on >180-day records; conflicting host triggers `CONF-*` entry in `conflicts`. |
| **Jurisdiction Accuracy (28 States + 8 UTs)** | Kerala state pension (unverified state scheme) vs Ladakh passport (Central framework in UT) vs Bihar emergency (`112`/`181`, excludes UP `1090`). | **Passed** — Kerala state pension returns `unverified_jurisdiction` + `https://kerala.gov.in/` (`discovered_unverified`); Ladakh passport returns `guidance_ready` citing `SRC-UNI-PASSPORT-SEVA`. |
| **Ingestion & External Discovery Safety** | `robots.txt` `Disallow: /private/`; SHA-256 update incrementing `version_history`; supersession tag marking old record `superseded`; commercial blog URL in search results. | **Passed** — `robots.txt` blocks cleanly (`failed_robots`); SHA-256 change bumps version & preserves history; commercial domain rejected (`rejected_non_official_count: 1`) while `.gov.in` marked `discovered_unverified`. |
| **Multilingual & Unknown Edge Queries** | Hinglish landlord deposit query; Tamil-script passport query (`detected_script: "ta"`); out-of-scope Mars orbital habitat radio query; overhanging neem tree query. | **Passed** — Hinglish & Tamil detected cleanly; Mars/neem queries return `insufficient_sources` with `human_referral.recommended: true` and zero fabricated laws. |

---

## 2. Calibration Finding During Evaluation

During initial suite runs, two edge cases surfaced and were fixed:
1. **Loose 4-character prefix matching in BM25**: `callsign` matched `call` (`4` chars) and `register` matched `registration`, inflating unrelated query scores above `0.45`. Raising prefix matching to `>= 5` characters, weighting BM25 by query token coverage ratio, and scaling metadata weights by `min(1, relevanceGate * 2.5)` eliminated false positives while preserving recall on valid queries.
2. **Legacy playbook vs Universal statute enrichment**: Queries matching a broad legacy keyword like `bank` (in a cheque-bounce query) previously stopped at the bank ombudsman playbook without surfacing `SRC-UNI-CHEQUE-BOUNCE-NI138`. Enriching matched playbooks in `fallback.js` with high-scoring (`>= 0.45`) universal statutes resolved this cleanly.

---

## 3. Suite Totals Observed After Final Edits

- **Unit & Integration Tests (`npm test`):** **39/39 passing** across 8 suites.
- **API E2E Regression Suites (`tier1`–`tier3`):** **40/40 subtests passing** with zero regressions on baseline `/health`, `/sources`, `/domains`, `/directory`, `/checklist`, `/guide`, `/draft`, and `429` rate-limiting contracts.
- **Live Browser Verification (`http://localhost:4011`):** Verified `/api/v1/health`, `/api/v1/knowledge/coverage`, `/api/v1/knowledge/sources`, and live UI submissions (`POST /api/v1/guide`) with HTTP `200`, zero console errors, and zero HTTP `500` errors.
