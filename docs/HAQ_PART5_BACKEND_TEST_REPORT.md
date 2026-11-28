# HAQ 2.0 — Part 5A Backend Test Report

**Part 5A Test Suite:** `tests/haq-part5a-action-centre.test.js`  
**Regression Suites:** `npm test` (13 test files) + API E2E (`tier1-api-features.e2e.mjs`, `tier2-api-boundaries.e2e.mjs`, `tier3-api-combinations.e2e.mjs`)  
**Environment:** `HAQ_DISABLE_LIVE_AI=true` (synthetic case/token fixtures; local HTTP API server; zero real citizen PII)

---

## 1. Part 5A Scenario Verification Matrix (16/16 Scenarios Passed)

| Test Group | Covered Scenarios | Observed Result |
|---|---|---|
| `Part 5A (1–8)` (`370.53 ms`) | 1. Case creation & updates (`retention_policy: 'ephemeral_session_only'`, `sensitive_uploads_stored: false`)<br>2. Multiple cases per citizen owner<br>3. Multiple issues inside a single case<br>4. Action-plan generation directly from Part 4 `processCitizenGuidance()`<br>5. Manual step completion & reopening (`externally_submitted: false`, rejects deadline without `deadline_source_id`)<br>6. Strict user control over 9 `CASE_STATUSES` (never auto-resolved)<br>7. Document checklists (`required` vs `optional`, missing-doc query, metadata-only, sensitive credential blocking)<br>8. Access isolation (Owner B gets `null` / cannot update or delete Owner A's cases or docs) | **PASS** |
| `Part 5A (9–16)` (`177.98 ms`) | 9. Draft generation (`is_draft_only: true`, `submitted_externally: false`, `is_legal_advice: false`, resolved `sources[]`)<br>10. Missing draft details & editable placeholders (`[YOUR FULL NAME]`)<br>11. Government scheme eligibility uncertainty (`additional_information_required`, `apparently_not_eligible`, `potentially_eligible`, `guarantees_approval: false`)<br>12. Verified authority discovery (Central & UP verified; Bihar shows Central-only verified fallback)<br>13. Reminder creation (`citizen_follow_up`, `in_app` notification adapter, `authority_responded: false`)<br>14. Invalid deadline rejection (malformed `2026-02-30` & `verified_official_deadline` without `source_id`)<br>15 & 16. Privacy/token enforcement (`401` missing/short token, `404` cross-owner, safe `DELETE`, zero raw `owner_key` leakage) + Parts 1–4 regression compatibility | **PASS** |

---

## 2. Full Regression Verification

- **`npm test`:** **62/62 passed** across all 13 unit/integration files (`3263.66 ms`), 0 failed, 0 skipped.
- **API E2E (`tier1`, `tier2`, `tier3`):** **40/40 passed** (`1273.34 ms`), 0 failed, 0 skipped.

---

## 3. Known Test & Architecture Limitations

- Runtime case/action/reminder store uses ephemeral in-memory state (`retention_policy: 'ephemeral_session_only'`); Postgres tables `citizen_cases` and `citizen_case_reminders` in `legal-knowledge/db/schema.sql` require configuring `DATABASE_URL`.
- Full OAuth/OIDC citizen account login is not yet built; owner isolation relies on session-scoped `x-citizen-token` SHA-256 hashing.
- Binary file uploads remain intentionally disabled (`upload_supported: false`) pending dedicated encrypted user document storage.
