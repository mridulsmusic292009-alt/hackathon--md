# HAQ 2.0 — Part 6A Comprehensive Security & Privacy Audit

**Scope:** Authentication, authorization, case/document isolation, API validation, rate limiting, CORS, XSS/injection, SSRF, prompt injection, secrets, dependency vulnerabilities (`npm --prefix backend audit --omit=dev`), logging, retention, and admin access.

---

## Risk Register

| ID | Area | Severity | Evidence & Observed State | Mitigation & Residual Status |
|---|---|---|---|---|
| `SEC-01` | Citizen Authentication & Cross-Device Sessions | **High** | No OAuth/OIDC citizen login; private cases use `x-citizen-token` SHA-256 `owner_key` (`caseManager.js`). | Strong per-token owner isolation (`401`/`404`), but multi-device recovery/auth requires IdP integration before wide public launch (**Unresolved for prod**). |
| `SEC-02` | Dependency Advisory (`zod` `<4.6.6`, installed `^3.24.2`) | **High** | `npm --prefix backend audit --omit=dev` flagged `GHSA-mrhx-c7xc-m3w5` (`CWE-770`, CVSS 7.5): unbounded collection validation memory exhaustion. | Mitigated via `express.json({ limit: '64kb' })` and `.max()` schema caps; upgrade to `zod@4.6.7+` scheduled (**Open dependency fix**). |
| `SEC-03` | Persistent Encrypted Database & Backups | **High** | `DATABASE_URL` unset locally; `ActionCentreStore` runs ephemeral in-memory (`ephemeral_session_only`). | Zero disk PII exposure in dev, but persistent encrypted Postgres + encrypted backups required before prod (**Unresolved for prod**). |
| `SEC-04` | Prompt Injection in Retrieved Webpages / Docs | **Medium** | External/ingested docs can embed directive payloads. | Neutralized by `sanitizeRetrievedText()`, `<UNTRUSTED_RETRIEVED_EVIDENCE>` Gemini delimiters, and post-LLM `enforceSafetyAndRoleGuard()` (**Mitigated**). |
| `SEC-05` | SSRF & Malicious Source Downloads | **Low** | User/admin source URLs validated in `collection/security.js`. | HTTPS + private IPv4/IPv6/cloud metadata blocking + redirect hop limits + 5MB cap + dangerous MIME rejection (**Mitigated**). |
| `SEC-06` | File Upload Security | **Low** | Binary citizen uploads disabled (`upload_supported: false`); checklists store metadata only. | Safe until dedicated virus-scanned/encrypted object storage is introduced (**Mitigated**). |
| `SEC-07` | Secret & Key Management / Logging | **Low** | Server-side `GEMINI_API_KEY`, `HAQ_ADMIN_TOKEN`, `BHASHINI_API_KEY`; redacted request logs only. | `health` and test suites verify zero secret leakage (**Mitigated**). |
| `SEC-08` | Rate Limiting & HTTP Hardening | **Low** | `helmet`, `cors` (origin lock in prod), `60 req/min` rate limiter (`429` tested in Tier 2 E2E). | Verified active (`Mitigated`). |

**Production Verdict:** Haq has strong defense-in-depth for API validation, PII redaction, SSRF, and prompt injection, **but is NOT yet cleared for open nationwide public deployment** until `SEC-01` (citizen auth), `SEC-02` (`zod` major upgrade), `SEC-03` (encrypted Postgres & backups), and state-level legal verification are completed.
