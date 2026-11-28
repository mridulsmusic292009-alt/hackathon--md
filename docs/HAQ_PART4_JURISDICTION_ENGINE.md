# HAQ 2.0 — Part 4A Jurisdiction & Applicability Engine

**Module:** `backend/src/reasoning/jurisdictionEngine.js`

---

## 1. Authority Tiers (`AUTHORITY_TIERS`)

The engine models all 9 Indian governance and institutional levels:
1. `central_government`
2. `state_government`
3. `district_administration`
4. `municipal_authority`
5. `panchayat`
6. `court_tribunal`
7. `police`
8. `public_authority`
9. `other_institution`

---

## 2. Per-Document Applicability Classification

`evaluateJurisdictionApplicability()` evaluates every retrieved source or evidence passage into 4 statuses:

- **`directly_applicable`:** Matches verified state/district jurisdiction (`IN-UP`, `IN-UP-LKO`, etc.).
- **`central_applicable`:** Central legislation (`IN-CENTRAL`) applicable pan-India subject to state variations.
- **`state_specific_inapplicable`:** Jurisdiction-locked state rule (e.g., `IN-UP`) encountered in a different state (`IN-MH`) or Central-only query -> marked `legally_applicable: false`.
- **`unverified_local`:** Requested state/local jurisdiction is not verified in Haq's registry -> marked `legally_applicable: false` for automated portal routing.

---

## 3. Material Missing Facts (`material_missing_facts`)

Targeted clarification triggers (`state_or_ut`, `central_vs_state_authority`, `scheme_eligibility_details`) are emitted **only** when missing jurisdictional or eligibility context materially changes the legal path—never blocking general guidance when reliable Central rules already answer the query.
