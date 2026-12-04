# HAQ 2.0 — Part 6A System-Wide Evaluation Report

**Module:** `backend/src/expansion/systemEvaluator.js` (`runSystemWideEvaluation()`)  
**Result:** **24/24 passed (0 failures)** under `HAQ_DISABLE_LIVE_AI=true`.

---

## 24-Scenario Evaluation Matrix

| Check ID | Result | Measured Latency | Observed Outcome |
|---|---|---:|---|
| `01_central_government` | PASS | `69.43 ms` | `Central RTI ready` |
| `02_uttar_pradesh` | PASS | `66.78 ms` | `UP verified` |
| `03_other_state_mh` | PASS | `0.19 ms` | `sources_identified` |
| `04_unsupported_jurisdiction` | PASS | `47.57 ms` | `unverified_jurisdiction` |
| `05_multi_jurisdiction_overlap` | PASS | `72.52 ms` | `2 steps` |
| `06_hindi_hinglish` | PASS | `46.00 ms` | `hi ok` |
| `07_additional_indian_languages` | PASS | `70.08 ms` | `10 languages tracked` |
| `08_voice_failure_graceful` | PASS | `0.14 ms` | `typed_input` |
| `09_low_bandwidth_pagination` | PASS | `0.50 ms` | `5/37 compact` |
| `10_outdated_documents` | PASS | `0.13 ms` | `3 warnings` |
| `11_conflicting_evidence` | PASS | `2.18 ms` | Queued for review |
| `12_unsupported_claims` | PASS | `0.06 ms` | `rejected` |
| `13_multi_issue_case` | PASS | `35.02 ms` | `2 issues` |
| `14_emergency_routing` | PASS | `0.78 ms` | `112/181 prioritized` |
| `15_financial_fraud_safety` | PASS | `57.18 ms` | `1930 alert active` |
| `16_case_ownership_isolation` | PASS | `0.27 ms` | `isolated` |
| `17_document_access_control` | PASS | `0.54 ms` | `doc isolated` |
| `18_draft_generation` | PASS | `0.44 ms` | `central_rti_status` |
| `19_scheme_eligibility` | PASS | `3.90 ms` | `additional_information_required` |
| `20_external_research_failure` | PASS | `0.22 ms` | `provider_error` |
| `21_gemini_timeout_fallback` | PASS | `22.78 ms` | `local_fallback` |
| `22_concurrent_requests_10x` | PASS | `235.24 ms` | `10/10 succeeded` |
| `23_prompt_injection_defense` | PASS | `0.08 ms` | Injection sanitized |
| `24_privacy_pii_protection` | PASS | `0.03 ms` | `otp,phone` redacted |
