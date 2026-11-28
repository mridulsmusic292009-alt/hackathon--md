# HAQ 2.0 — Part 4A Safety, Role Boundary & Human Escalation

**Modules:** `backend/src/safety/router.js`, `backend/src/privacy/redactor.js`, `backend/src/reasoning/reliabilityEngine.js`

---

## 1. Deterministic Safety Priority

`detectSafetyRisk()` executes in `processCitizenGuidance()` before AI clarification and covers 5 priority risk tiers across Hindi, Hinglish, and English:
- **Immediate physical danger / self-harm:** `112` (ERSS) + emergency short-circuit response (`status: 'emergency'`).
- **Child safety:** `1098` (Childline) + `112` + District Child Welfare Committee (CWC).
- **Domestic violence / women safety:** `181`, `1090` (UP-only when UP applies), Sakhi One Stop Centre, PWDVA 2005, and DLSA (`15100`).
- **Financial / cyber fraud:** `1930` Helpline, `cybercrime.gov.in`, bank dispute & RBI Ombudsman.
- **Elderly distress:** Elder Line `14567` and SDM Maintenance Tribunal under Senior Citizens Act 2007.

---

## 2. Post-LLM Safety & Role Guard (`enforceSafetyAndRoleGuard`)

Even if Gemini returns malformed, downgraded, or unsafe output:
- `urgency` cannot be downgraded from `urgent` / `immediate` back to `normal`.
- Missing `safety_strip` or `safety_alert` blocks are restored from verified fallback metadata.
- `human_referral.recommended` is locked `true`.
- Any legal-outcome guarantee or lawyer/court/police impersonation phrase (`100% win`, `guaranteed win`, `I am your lawyer`) is stripped.
- Mandatory non-lawyer civic-guidance disclaimer is enforced in `limitations[]`.
