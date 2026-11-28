# HAQ 2.0 — Part 4A Decision & Clarification Engine

**Modules:** `backend/src/reasoning/decisionEngine.js`, `backend/src/reasoning/clarificationEngine.js`

---

## 1. 8-Part Generic Decision Structure (`buildReliableDecision`)

Rather than separate hardcoded engines per topic, `buildReliableDecision()` composes a standardized 8-part `decision_plan` from grounded evidence, verified contacts, and checklist outputs across any citizen domain:

1. `what_it_means`
2. `verified_information_applicable[]` (source ID, title, binding tier, effective date, version)
3. `available_options[]` (grounded citizen rights & options)
4. `relevant_authorities[]` (named offices, helplines, portals — avoids generic "contact authorities" where specific bodies are known)
5. `ordered_next_steps[]` (step-by-step actions, submission portals, escalation path)
6. `required_documents_and_info[]`
7. `human_assistance` (`recommended`, `urgency`, `reason`, `verified_channels[]`)
8. `remaining_uncertainties[]`

---

## 2. Clarification Engine Rules (`generateTargetedClarifications`)

- Asks at most 2 material questions (`state_or_ut`, `central_vs_state_authority`, `scheme_eligibility_details`) with clear `why_needed` explanations and `quick_options[]`.
- Enforces `can_proceed_with_partial_info: true`.
- Evaluates stateless multi-turn `session_context` so answered details disappear automatically on subsequent turns without storing conversations.
- Enforces `containsSensitiveCredentialRequest()` to block asking for Aadhaar numbers, PANs, bank account numbers, IFSC, PINs, passwords, or OTPs (`requests_sensitive_credentials: false`).
