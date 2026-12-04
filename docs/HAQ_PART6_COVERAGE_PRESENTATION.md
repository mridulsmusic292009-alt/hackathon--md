# HAQ 2.0 Part 6B — Transparent All-India Coverage Presentation

## Objective
Present Haq's actual verification boundaries clearly so citizens, legal aid workers, and reviewers immediately see what is verified (`IN-CENTRAL`, `IN-UP`) vs. where only Central laws and unverified state portal links exist (`35` remaining States/UTs) without ever fabricating pan-India certainty.

## What Was Implemented
1. **Dedicated Coverage & Languages Sub-Tab (`frontend/src/components/SourcesView.tsx`, `frontend/src/components/CoverageView.tsx`)**:
   - Added a two-tab switcher inside **Help & Sources**: **`Official Sources`** | **`Coverage & Languages`**.
   - Fetches real backend truth from:
     - `GET /api/v1/expansion/coverage` (`fetchExpansionCoverage()`)
     - `GET /api/v1/expansion/jurisdictions?page=&page_size=10&compact=true` (`fetchExpansionJurisdictions()`)
     - `GET /api/v1/expansion/languages` (`fetchExpansionLanguages()`)

2. **Honest Metrics & Status Differentiation (`CoverageView.tsx`)**:
   - Renders an explicit **Honest Coverage Notice** banner matching `pan_india_fully_verified: false`:
     - `"2 of 37 tracked Indian jurisdictions (Central & Uttar Pradesh) are currently verified for specified subjects. Remaining states rely on verified Central laws and disclose unverified state portals honestly."`
   - Displays exact summary counts (`Verified: 2 · Partial: 0 · Portal identified / Unresearched: 35`), searchable filter (e.g., `"Maharashtra"`, `"Bihar"`), and `10`-per-page pagination across all `37` tracked jurisdictions.
   - Uses color- and text-differentiated `StatusBadge` labels (`Verified for specified subjects`, `Partially supported`, `Official portal identified`, `Not yet researched`) instead of any `100%` or pan-India completeness badge.

3. **Language Capability Breakdown**:
   - Renders `Full verified` (`3`: `English`, `Hindi`, `Hinglish`) separately from `Query-assisted` (`7`: `Marathi`, `Bengali`, `Tamil`, `Telugu`, `Gujarati`, `Kannada`, `Punjabi`).

## Verification
- Automated E2E (`tests/e2e/specs/part6b-expansion-readiness.e2e.mjs` Test 3): Verified banner disclosure, 37-jurisdiction paginated list, search filtering (`Maharashtra`, `Bihar`), and 10-language capability breakdown.
- Live Chromium check (`http://localhost:4021`): Verified exact coverage counts (`2` verified, `35` portal identified/unresearched, `0` partial), working `Next`/`Previous` pagination (`Page 1 of 4 (37 total)`), and zero numeric percentages anywhere in coverage claims.
