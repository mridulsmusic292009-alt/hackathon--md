# HAQ 2.0 — Part 4A Evidence-Based Reasoning & Reliability Engine

**Modules:** `backend/src/reasoning/evidenceReasoning.js`, `backend/src/reasoning/reliabilityEngine.js`

---

## 1. Source Binding Hierarchy (`SOURCE_BINDING_TIERS`)

`classifySourceBindingTier()` assigns every retrieved record to one of 6 authority tiers:
1. `binding_legislation_and_rules` (`act`, `rule`, `constitution`, `primary_statute`)
2. `government_notification` (`notification`, `gazette`, `circular`)
3. `official_procedural_guidance` (`portal_guide`, `scheme`, `regulator_guideline`)
4. `departmental_explanation` (`official_government_explanatory`, `administrative_guidance`)
5. `institutional_guidance` (`authoritative_institutional`, `framework_and_civil`)
6. `secondary_commentary` (fallback tier)

---

## 2. Evidence-to-Claim Mapping & Unsupported Claim Rejection (`reasonOverEvidence`)

- Maps claims across `detected_issues`, `rights_and_options`, and `workflow_steps` to retrieved `source_ids`, `evidence_ids`, `binding_tier`, `effective_date`, and `document_version`.
- Rejects fabricated or missing citations (`rejected_claims[]`), strips repealed/superseded documents (`amendment_status: repealed | superseded`) from current applicability, and blocks `state_specific_inapplicable` sources from supporting out-of-jurisdiction claims.
- Preserves `superseded_or_outdated_warnings[]`, `conflicting_sources[]`, and `missing_evidence_areas[]`.

---

## 3. Qualitative Confidence & Uncertainty Management (`assessReliability`)

Evaluates 8 internal dimensions (`source_authority`, `evidence_relevance`, `jurisdiction_match`, `document_freshness`, `legal_applicability`, `contradictions`, `missing_information`, `retrieval_quality`) without arbitrary numeric percentages (`contains_percentage_scores: false`), returning one of 5 citizen-readable `RELIABILITY_OUTCOMES`:

1. `supported_by_official_information`
2. `partially_verified`
3. `more_information_required`
4. `conflicting_information_found`
5. `no_sufficiently_reliable_source_found`
