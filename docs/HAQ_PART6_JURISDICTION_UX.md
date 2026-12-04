# HAQ 2.0 Part 6B — Jurisdiction & All-India Location UX

## Objective
Enable Indian citizens anywhere in the country to scope their problem by State/UT, optional District, and optional Local Authority tier while keeping Central vs. State responsibility transparent and never pretending unverified state portals are fully verified.

## What Was Implemented
1. **Searchable/Structured Jurisdiction Selection (`frontend/src/components/IntakeBar.tsx`, `frontend/src/App.tsx`)**:
   - Upgraded `#haq-location-select` from 3 basic choices to 39 clear options covering:
     - `Uttar Pradesh — Lucknow (Verified)` (`uttar_pradesh`)
     - `Central Govt / All India` (`central`)
     - `Auto-detect from message` (`auto`)
     - `Another State (Outside UP)` (`other_state`)
     - All remaining 35 Indian States and Union Territories (`<State/UT> (Central laws apply)`).
   - Added optional inputs bound to `UIPrefs` (`districtChoice`, `localAuthorityTier`) persisted locally in `frontend/src/storage/prefsStore.ts` (`haq:prefs:v1`):
     - Optional **District** text input (e.g., Lucknow, Patna, Pune).
     - Optional **Local Authority Tier** selector (Gram Panchayat / Block, Municipal Corporation / ULB, District Administration, State Secretariat / Directorate, Central Ministry / Portal).
   - Added a one-click **`Reset location`** button when a custom state, district, or authority tier is set, returning cleanly to defaults without clearing the citizen's problem draft.

2. **Central vs. State Distinction & Honest Verification Badges**:
   - Beside `#haq-location-select`, `IntakeBar.tsx` renders an immediate coverage status indicator:
     - Verified states/central (`IN-CENTRAL`, `IN-UP`): `"Verified coverage (specified subjects)"`.
     - Unverified states/UTs (e.g., Bihar, Maharashtra): amber notice `"Central rules apply · State portals unverified"` with clear explanation that national statutes (RTI, Labour Codes, BNSS/BNS, Consumer Protection) still apply while state-specific portal rules remain unverified.
   - `App.tsx` (`getJurisdictionHint()`) passes structured jurisdiction hints including optional district and local authority context into `/api/v1/guide`.

3. **Zero Forced Permissions**:
   - No `navigator.geolocation.getCurrentPosition` or browser GPS/location permission request is triggered anywhere in the application. Citizens stay in full control of their location selection.

## Verification Summary
- Automated E2E (`tests/e2e/specs/part6b-expansion-readiness.e2e.mjs` Test 1): Verified Central, UP, and Bihar + Patna District + District Administration selection, amber unverified badge display, zero GPS prompts, and `Reset location`.
- Live Chromium check (`http://localhost:4021`): Verified all 39 location options, `Bihar (Central laws apply)` + District `"Patna"` + `"District Administration"`, honest coverage pills, and clean reset with 0 console errors.
