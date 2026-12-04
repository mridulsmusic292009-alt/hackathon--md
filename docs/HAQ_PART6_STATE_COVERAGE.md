# HAQ 2.0 — Part 6A All-India State Coverage Assessment

**Module:** `backend/src/expansion/indiaJurisdictions.js` (`assessStateCoverage`, `getAllIndiaCoverageReport`, `STATE_COVERAGE_STATUSES`)  
**Endpoint:** `GET /api/v1/expansion/coverage`

---

## 1. Coverage Statuses (`STATE_COVERAGE_STATUSES` — 8 States)

1. `not_researched`
2. `sources_identified`
3. `sources_collected`
4. `processing`
5. `awaiting_verification`
6. `partially_covered`
7. `verified_for_specified_subjects`
8. `periodic_review_required`

---

## 2. Honest Current Coverage Snapshot (37 Canonical Jurisdictions)

Coverage is computed dynamically from verified `UniversalRegistry` entries, Part 2 `CollectionStorage`, and `getDirectory()` rather than dropdown presence:
- **Verified (`verified_for_specified_subjects`):** Central Government (`IN-CENTRAL`) and Uttar Pradesh (`IN-UP`, including District Lucknow `IN-UP-LKO`).
- **Identified Only (`sources_identified`):** Remaining 27 States and 8 Union Territories have official main government gateway URLs recorded and receive Central statutory/helpline fallback with explicit `state_verified: false` disclosures.
- **`pan_india_fully_verified: false`** is explicitly asserted in API responses.
