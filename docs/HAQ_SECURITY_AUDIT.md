# Haq — Security, Privacy & Functionality Audit (First Pass)

**Audit Scope:** Express backend (`backend/`), Cloudflare Worker & D1 adapter (`cloudflare/worker.js`, `cloudflare/schema.sql`), Firebase rules & integration (`firestore.rules`, `storage.rules`, `backend/src/firebase/`), Gemini AI integration (`backend/src/ai/gemini.js`, `backend/src/workflows/orchestrator.js`), Frontend (`frontend/src/`), and environment/deployment configuration (`.env.example`, `wrangler.jsonc`, `firebase.json`).

**Severity Definitions:**
- **CRITICAL** — Immediate risk of credential compromise, server compromise, or exposure of sensitive citizen data.
- **HIGH** — Significant unauthorised access or security weakness.
- **MEDIUM** — Exploitable weakness with limited impact or additional conditions.
- **LOW** — Minor security or configuration concern.
- **INFORMATIONAL** — Improvement recommendation.

---

## Executive Summary

**Executive Summary:** Haq implements strong baseline privacy and AI-safety defenses (pre-AI PII redaction in `backend/src/privacy/redactor.js`, deterministic emergency short-circuiting in `backend/src/safety/router.js`, `store: false` on Gemini Interactions API calls, SSRF protection in `backend/src/collection/security.js`, and owner-isolated `firestore.rules` / `storage.rules`). All **2 CRITICAL**, **4 HIGH**, **3 MEDIUM**, and **2 LOW** findings identified during this audit—including Express CSP, `zod` v4 upgrade, frontend `@grpc/grpc-js` override, local `.env` `HAQ_ADMIN_TOKEN` rotation, `firestore.rules` `storagePath` prefix enforcement, and D1-backed shared Worker rate limiting—have been resolved and verified.

---

## Findings Register

| ID | Severity | Area | Affected File(s) / Endpoint(s) | Evidence & Impact | Status |
|---|---|---|---|---|---|
| `AUD-01` | **CRITICAL** | Session Secret Management | `cloudflare/worker.js` (`getSessionSecret`, `signSessionToken`, `verifySessionToken`, `/auth/google/start`, `/auth/me`) | `getSessionSecret(env)` fell back to the hardcoded literal `'haq-dev-session-secret-change-me'` when `AUTH_SESSION_SECRET` and `HAQ_ADMIN_TOKEN` were unset. Any attacker could forge valid `haq_session` cookies for any Google `sub` and read, modify, or delete another user's private D1 cases. | **Fixed** (fails closed; `503` if unconfigured) |
| `AUD-02` | **CRITICAL** | Unauthenticated Admin / Write Routes | `backend/src/routes/api.js` (`POST /api/v1/knowledge/sources`, `POST /api/v1/knowledge/ingest/run`, `GET /api/v1/knowledge/ingest/status`) | Three administrative registry-write and ingestion-trigger endpoints lacked `requireAdminAuth`. Any anonymous visitor could register unverified sources or trigger `runScheduledSyncCycle({ dryRun: false })`. | **Fixed** (gated with `requireAdminAuth`) |
| `AUD-03` | **HIGH** | OAuth Login CSRF | `cloudflare/worker.js` (`GET /auth/google/start`, `GET /auth/google/callback`) | The OAuth `state` token carried a signed `{ nonce, exp }` payload not bound to the initiating browser session. An attacker could replay an OAuth callback URL to force a victim into the attacker's Google account (Login CSRF). | **Fixed** (bound `haq_oauth_state` `HttpOnly; SameSite=Lax` cookie verified on callback) |
| `AUD-04` | **HIGH** | Worker HTTP Hardening, CORS, Body Cap & Rate Limiting | `cloudflare/worker.js`, `cloudflare/schema.sql` (`json`, `readJsonBody`, `checkRateLimit`, `handleApi`, `/privacy`, `/terms`) | Returned `Access-Control-Allow-Origin: *` on all API routes, parsed unbounded `request.json()` payloads, lacked security headers, and had no rate limit on AI routes. | **Fixed** (origin allowlist, `64KB` cap -> `413`, security headers, D1-backed shared `60/min` & `25/min` AI limiter with isolate fallback) |
| `AUD-05` | **HIGH** | Worker Reminder Argument-Order Bug | `cloudflare/worker.js` (`POST /api/v1/action-centre/cases/:caseId/reminders`) | Called `validateAndCreateReminder(actionStore, ownerKey, caseId, body)` instead of `(ownerKey, caseId, body, actionStore)`, causing reminder creation and validation on the Worker to fail. | **Fixed** (corrected argument order + `404` on missing case) |
| `AUD-06` | **HIGH** | AI Endpoint Rate Limiting & `413` Handling | `backend/server.js` (`/api/v1/guide`, `/api/v1/decision/analyze`, `/api/v1/knowledge/discover`, `/api/v1/retrieval/research`, error handler) | Expensive AI-backed endpoints shared the general `60 req/min` limit, and Express's error handler converted `express.json({ limit: '64kb' })` `entity.too.large` errors (`413`) into `500`. | **Fixed** (`25 req/min` `aiLimiter` + explicit `413` response) |
| `AUD-07` | **MEDIUM** | Revoked Token Check on Account Deletion | `backend/src/routes/firebase.js` (`DELETE /api/v1/firebase/account`) | `requireFirebaseAuth(deps)` defaulted `checkRevoked` to `false` on irreversible cascade account deletion. | **Fixed** (`checkRevoked: true`) |
| `AUD-08` | **MEDIUM** | Express Content Security Policy Disabled | `backend/server.js` (`helmet` `contentSecurityPolicy`) | Express previously set `helmet({ contentSecurityPolicy: false })`. | **Fixed** (explicit CSP with `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, Google Fonts & Firebase/Google OAuth allowlists) |
| `AUD-09` | **MEDIUM** | Dependency Advisories (`npm audit --omit=dev`) | `backend/package.json` (`zod`), `frontend/package.json` (`@grpc/grpc-js` override) | `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`) and `@grpc/grpc-js <=1.13.5` (`GHSA-m9gg-hp2v-232j`, `GHSA-f596-whhp-79r4`). | **Fixed** (upgraded `zod@^4.6.7`, added `@grpc/grpc-js >=1.13.6` override; `npm audit --omit=dev` reports 0 vulnerabilities in both packages) |
| `AUD-10` | **LOW** | Firestore `storagePath` Prefix Check | `firestore.rules` (`cases/{caseId}/documents/{docId}`) | `storagePath` previously checked length `1..512` without enforcing `^cases/<uid>/<caseId>/[^/]+$` and blocking `..` traversal. | **Fixed** (regex prefix & traversal guard added to `create` and `update` rules) |
| `AUD-11` | **LOW** | Weak Local `.env` Admin Token | `.env` (gitignored, untracked) | Local `.env` previously had an 8-character `HAQ_ADMIN_TOKEN`. | **Fixed** (rotated to 64-hex-char random secret locally) |

---

## Phase-by-Phase Verification Findings

### Phase 2 — API Key & Secret Protection
- **Server-side keys:** `GEMINI_API_KEY`, `HAQ_ADMIN_TOKEN`, `BHASHINI_API_KEY`, `FIREBASE_SCHEDULER_SECRET`, and `AUTH_SESSION_SECRET` are read exclusively in backend/Worker code (`backend/src/config.js`, `cloudflare/worker.js`).
- **Git & `.gitignore`:** `.env`, `.env.local`, `.env.*.local`, `frontend/dist/`, and `cloudflare/dist/` are gitignored. `git log --all` scans for `.env`, `AIzaSy`, and `BEGIN PRIVATE KEY` returned **zero** matches.
- **Frontend bundle:** Built `frontend/dist/assets/*.js` (`npm run build:frontend`) contains only public `VITE_FIREBASE_*` config slots and the UI input label `'HAQ_ADMIN_TOKEN'` in `AdminApp.tsx` (entered by an operator at runtime and held in `sessionStorage` only). Zero private API keys or credentials exist in the bundle.
- **Logs & error bodies:** Express logs method, path (without query string), status, and duration only; error handlers return redacted JSON without stack traces or env vars.

### Phase 3 — Authentication & Authorisation
- **Express Citizen Action Centre (`/api/v1/action-centre/cases/*`):** Enforces `requireCitizenIdentity()` (verified Firebase ID JWT or 16+ char `x-citizen-token` hashed via SHA-256 to `owner_key`). All reads, updates, deletes, checklists, and reminders filter by `owner_key` and return `404` on cross-user access.
- **Express Admin (`/api/v1/admin/collection/*`, `/api/v1/expansion/states|maintenance`, and now `/api/v1/knowledge/sources|ingest/*`):** Protected by `requireAdminAuth` using `crypto.timingSafeEqual` against `HAQ_ADMIN_TOKEN` or Firebase ID token with `admin === true` custom claim. Returns `503` fail-closed when unconfigured.
- **Cloudflare Worker (`/api/v1/action-centre/cases/*`, `/auth/*`):** Now fails closed without `AUTH_SESSION_SECRET`/`HAQ_ADMIN_TOKEN`, validates `haq_oauth_state` cookie against OAuth `state` nonce, verifies HMAC-SHA256 session cookies in constant time, and scopes D1 SQL queries strictly by `WHERE owner_key = ?`.

### Phase 4 — Database & Data Privacy
- **Zero Conversation Persistence:** Neither Express, Firestore (`FORBIDDEN_CONVERSATION_KEYS`), D1 (`cloudflare/schema.sql`), nor Gemini (`store: false`) persists raw citizen Q&A chat logs by default.
- **Firestore & Storage Rules:** `firestore.rules` enforces `isOwner(uid)` on `users/{uid}` and `user_preferences/{uid}`, `ownerUid == request.auth.uid` and `parentCaseOwned(caseId)` on `cases/{caseId}` and subcollections (`documents`, `reminders`), `isAdmin()` on `admin_metadata` and `scheduled_jobs`, and `allow read, write: if false;` catch-all. `storage.rules` enforces owner path isolation, MIME allowlist (`pdf`, `png`, `jpeg`, `webp`, `text/plain`), 10 MiB cap, and path-traversal rejection.
- **Cloudflare D1:** Parameterized `.prepare(...).bind(...)` queries only across `citizen_cases`, `admin_state`, and `google_users` — no string-interpolated SQL.

### Phase 5 — API & Server Security
- Express uses `helmet`, `cors` (restricted to `CORS_ORIGIN` in production), `express.json({ limit: '64kb' })` (now returning `413` cleanly), general `60 req/min` rate limit, and `25 req/min` AI rate limit.
- Cloudflare Worker now enforces `64KB` JSON cap (`413`), security headers, origin-allowlisted CORS, and per-isolate `60/min` (`25/min` AI) rate limiting. *(Note: cross-isolate global enforcement requires Cloudflare WAF Rate Limiting rules.)*
- SSRF protection in `backend/src/collection/security.js` enforces HTTPS, blocks loopback/private/link-local/cloud-metadata IPv4 & IPv6 ranges (including DNS resolution checks), re-validates up to 3 redirect hops, caps downloads at 5 MiB, and blocks executable/JS MIME types.

### Phase 6 — Gemini & AI Security
- Pre-AI redaction (`redactPII` in `backend/src/privacy/redactor.js`) strips OTP/PIN, bank account numbers, IFSC, PAN, Aadhaar, email, phone, PIN-coded addresses, and self-introduced names before calling Gemini.
- Deterministic safety router (`detectSafetyRisk` in `backend/src/safety/router.js`) runs before any LLM workflow and short-circuits immediate danger (e.g., physical violence, self-harm, child danger) to verified helplines (`112`, `181`, `1098`) regardless of prompt-injection text.
- Retrieved external passages are sanitized (`sanitizeRetrievedText`) and wrapped in `<UNTRUSTED_RETRIEVED_EVIDENCE>` delimiters; post-LLM validation (`validateAndGroundGuidance` & `enforceSafetyAndRoleGuard`) strips fabricated `SRC-*` IDs and forbidden outcome guarantees.
- Gemini has **no** arbitrary shell/DB tool execution; its only SDK tool is read-only `google_search` in `discoverOfficialSourcesWithSearch`, whose output is filtered through `isApprovedOfficialUrl()`.

### Phase 8 — Frontend Security & Functionality
- No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` in `frontend/src/`. `DraftModal.tsx` builds print-safe DOM nodes without `innerHTML`.
- All API calls target `/api/v1` (via `getApiBaseUrl()`). Citizen local guest cases/drafts stay in browser `localStorage` (`haq:v2:*`) unless the user explicitly signs in. Admin token is stored in tab `sessionStorage` only and cleared on sign-out.
