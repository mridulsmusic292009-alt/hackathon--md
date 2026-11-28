# HAQ 2.0 — Part 4A Backend Test Report

**Part 4A Test Suite:** `tests/haq-part4a-decision-engine.test.js`  
**Regression Suites:** `npm test` (12 test files) + API E2E (`tier1-api-features.e2e.mjs`, `tier2-api-boundaries.e2e.mjs`, `tier3-api-combinations.e2e.mjs`)  
**Environment:** `HAQ_DISABLE_LIVE_AI=true` (deterministic synthetic scenarios + injected mock AI / retrieval failure overrides; zero real citizen PII)

---

## 1. Part 4A Scenario Verification Matrix (17/17 Scenarios Passed)

| Test Group | Covered Scenarios | Observed Result |
|---|---|---|
| `Part 4A (1–5)` (`849.72 ms`) | 1. Simple citizen question (Central RTI) -> grounded `decision_plan`, zero `%` scores, binding tier check<br>2. Multi-issue situation (unpaid salary + termination threat) -> `connected_issues[]` with `relationship_note`<br>3. Hindi (`मेरी वृद्धावस्था पेंशन...`) & Hinglish (`Mera employer salary nahi de raha...`) reasoning & localized labels<br>4. Missing jurisdiction -> `needs_clarification` without sensitive credential requests<br>5. Central vs State applicability -> `SRC-UP-SSPY` marked `state_specific_inapplicable` for Maharashtra while `SRC-CEN-CPGRAMS` marked `central_applicable` | **PASS** |
| `Part 4A (6–11)` (`0.81 ms`) | 6. Conflicting official documents -> `conflicting_information_found` outcome & conflicts preserved<br>7. Outdated/superseded law (`SRC-HIST-IPC-1860`) -> `legally_applicable: false` & warning flagged<br>8 & 10. Unsupported claim / fabricated citation (`SRC-FAKE-404`) -> rejected cleanly (`rejected_claims.length === 2`)<br>9. Missing evidence -> `no_sufficiently_reliable_source_found`<br>11. Multi-turn clarification via stateless `session_context` (`turn1 -> needs_clarification: true`, `turn2 -> false`; `containsSensitiveCredentialRequest` `false`) | **PASS** |
| `Part 4A (12–17)` (`556.59 ms`) | 12. Immediate danger, child safety (`1098`), & `enforceSafetyAndRoleGuard` non-override against downgraded/unsafe mock Gemini output<br>13. Financial fraud (UPI scam) -> `urgency: 'urgent'`, `safety_strip`, `human_assistance.recommended: true`<br>14 & 15. Invalid Gemini response & `GEMINI_TIMEOUT`/`ETIMEDOUT` in `checkCalibratedSafetyRisk`/`understandProblem`/`generateGroundedGuidance` -> clean failover (`local_fallback`)<br>16. Retrieval provider failure (`broken_provider`) -> `retrieval_quality: 'degraded'` without crash<br>17. `POST /api/v1/decision/analyze` REST contract & Part 1–3 compatibility | **PASS** |

---

## 2. Full Regression Verification

- **`npm test`:** **60/60 passed** across all 12 unit/integration suites (`2903.99 ms`), 0 failed, 0 skipped.
- **API E2E (`tier1`, `tier2`, `tier3`):** **40/40 passed** (`1274.30 ms`), 0 failed, 0 skipped.
- **Bugs Caught & Fixed During Testing:**
  1. Reordered `enforceSafetyAndRoleGuard()` before `buildReliableDecision()` in `backend/src/workflows/orchestrator.js` so `decision_plan.human_assistance.recommended` reflects urgent safety risks reliably.
  2. Added `try/catch` fail-safe wrappers around `aiProvider.checkCalibratedSafetyRisk()` (`orchestrator.js`) and `aiProvider.understandProblem()` (`understanding/engine.js`) so unexpected SDK/network timeouts never abort deterministic citizen safety or rule-based analysis.
