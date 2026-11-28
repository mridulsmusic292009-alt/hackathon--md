# HAQ 2.0 — Part 5A Government Scheme Assistance

**Module:** `backend/src/actionCentre/schemeAssistance.js` (`discoverAndAssessSchemes`, `ELIGIBILITY_OUTCOMES`)  
**Endpoint:** `POST /api/v1/action-centre/schemes/assist`

---

## 1. Scheme Retrieval & Metadata

Uses `getUniversalRegistryEntries()` and Part 3 `HybridRetriever` filtered to government schemes, returning:
`scheme_id`, `official_scheme_name`, `issuing_department`, `jurisdiction`, `eligibility_criteria`, `required_documents[]`, `application_process`, `benefits`, `important_dates`, `official_application_url`, `source_id`, and `verification_status`.

---

## 2. Honest Eligibility Assessment (`ELIGIBILITY_OUTCOMES`)

Never invents eligibility rules or guarantees benefit approval (`guarantees_approval: false`). Assigns one of 4 strict outcomes:
1. `potentially_eligible` — Verified criteria and stated jurisdiction/profile align (subject to departmental verification).
2. `additional_information_required` — Key profile attributes (state, age, income/social category) are missing.
3. `not_enough_evidence_to_determine` — Unverified state rules or unverified scheme record.
4. `apparently_not_eligible` — Stated state explicitly conflicts with a state-restricted scheme (e.g., Maharashtra resident checking UP-only SSPY).
