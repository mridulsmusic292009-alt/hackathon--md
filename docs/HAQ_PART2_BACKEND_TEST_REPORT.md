# HAQ 2.0 — Part 2A Backend Test Report

**Test Suite:** `tests/haq-part2a-knowledge-collection.test.js`  
**Regression Suites:** Full `npm test` (10 test files) + API E2E (`tier1-api-features.e2e.mjs`, `tier2-api-boundaries.e2e.mjs`, `tier3-api-combinations.e2e.mjs`)  
**Environment:** `HAQ_DISABLE_LIVE_AI=true` (local `node:http` mock official source server; no external network calls)

---

## 1. Test Coverage Matrix (18 Required Part 2A Scenarios)

All 18 scenarios in `tests/haq-part2a-knowledge-collection.test.js` are organized into 4 deterministic `node:test` suites and passed:

| Group | Covered Scenarios | Observed Result |
|---|---|---|
| `Part 2A (1–8)` | 1. HTML source ingestion (`created`, v1, `awaiting_review`, `index_ready_source`)<br>2. Text PDF ingestion (`extractContent` text stream extraction)<br>3. Scanned PDF failing safely when `ocrAdapter` is absent (`ocr_failed`)<br>4. Scanned PDF succeeding when mock `ocrAdapter` is supplied (`ocr_extracted`)<br>5. JSON structured dataset ingestion<br>6. API response ingestion (`rest_api` + JSON extraction)<br>7. Duplicate content skipping (`duplicate_skipped`, v1 preserved)<br>8. Content change versioning & permanent historical preservation (`new_version_created`, v1 archived, diff summary, `possible_legal_change_flagged`) | **PASS** (172.05 ms in full run) |
| `Part 2A (9–10)` | 9. Scheduled monitoring (`isSourceDue`, `runScheduledMonitoring`) & `404` marking source inactive (`active: false`)<br>10. Failed job retry (`retryFailedJob` / backoff retries after transient 500 error) | **PASS** (40.93 ms in full run) |
| `Part 2A (11–14)` | 11. Invalid URL rejection & SSRF blocking (`http://169.254.169.254/...`, `127.0.0.1`, private IPs via `isPrivateIpAddress` and `validateSafeSourceUrl`)<br>12. Oversized file rejection (`collectionMaxBytes` exceeded)<br>13. Missing required metadata detection (`runDocumentQualityChecks` -> `missing_metadata`)<br>14. Malformed / broken quality checks (`invalid_publication_date`, `incorrect_jurisdiction`, `conflicting_version`, `empty_extraction`) | **PASS** (37.18 ms in full run) |
| `Part 2A (15–18)` | 15. Jurisdiction classification (`Central`, `IN-UP`, `IN-UP-LKO`, invalid rejection)<br>16. PostgreSQL failure resilience (`failingPgPool` records `dbErrors` without crashing `CollectionStorage`)<br>17. Existing 41 JSON `getAllLocalSources()` & Part 1 `processCitizenGuidance()` compatibility<br>18. Admin authentication enforcement (`401` missing/bad token, `200` valid Bearer token, `400` SSRF POST on `/api/v1/admin/collection/sources`) | **PASS** (125.86 ms in full run) |

---

## 2. Regression & Integration Execution Results

- **Standalone Part 2A Suite (`node --test tests/haq-part2a-knowledge-collection.test.js`):** 4/4 tests passed (0 failed, 0 skipped, 376.37 ms).
- **Full Backend Unit & Integration Suite (`npm test`):** 54/54 tests passed across all 10 files (0 failed, 0 skipped, 1378.11 ms).
- **API E2E Suite (`tier1`, `tier2`, `tier3`):** 40/40 tests passed (0 failed, 0 skipped, 771.78 ms).

---

## 3. Known Test Limitations

- External live `.gov.in` portals and live PostgreSQL (`DATABASE_URL`) were not exercised in automated tests; transport, OCR, and DB persistence errors were tested deterministically against mock HTTP servers, mock `ocrAdapter`, and a failing mock `pgPool`.
