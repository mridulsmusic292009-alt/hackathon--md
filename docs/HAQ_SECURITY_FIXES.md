# Haq — Security Fixes Log (First Pass)

All fixes below are small, reversible, within the existing Express and Cloudflare Worker architecture, and verified by automated tests without modifying the UI or migrating databases.

---

## Summary of Fixes Implemented

| Fix ID | Audit Finding | File(s) Modified | Change Summary | Verification |
|---|---|---|---|---|
| `FIX-01` | `AUD-01` (**CRITICAL**) | `cloudflare/worker.js` | Removed hardcoded fallback session secret `'haq-dev-session-secret-change-me'`. `getSessionSecret(env)` now returns `''` when unset; `signSessionToken`/`verifySessionToken` fail closed; `/auth/google/start` returns `503` if unconfigured. | `tests/haq-security-audit.test.js` (Worker forged-cookie & `503` assertions) |
| `FIX-02` | `AUD-02` (**CRITICAL**) | `backend/src/routes/api.js` | Added `requireAdminAuth` middleware to `POST /api/v1/knowledge/sources`, `POST /api/v1/knowledge/ingest/run`, and `GET /api/v1/knowledge/ingest/status`. | `tests/haq-security-audit.test.js` (`401` without/invalid token, `200` with valid token) |
| `FIX-03` | `AUD-03` (**HIGH**) | `cloudflare/worker.js` | Added `haq_oauth_state` `HttpOnly; SameSite=Lax` cookie (`Path=/api/v1/auth/google/callback`, `Secure` on HTTPS) on `/auth/google/start` and constant-time nonce verification + cookie clearing on `/auth/google/callback` to prevent Login CSRF. | `tests/haq-security-audit.test.js` (callback without CSRF cookie redirects to `/?auth=error`) |
| `FIX-04` | `AUD-04` (**HIGH**) | `cloudflare/worker.js` | Replaced wildcard `Access-Control-Allow-Origin: *` with `resolveCorsOrigin` (`url.origin` + `env.CORS_ORIGIN` allowlist, `Vary: Origin`); added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` headers; enforced `64KB` (`65536` bytes) JSON body limit returning `413`; added per-isolate sliding-window rate limiter (`60/min` general, `25/min` AI). | `tests/haq-security-audit.test.js` (headers, untrusted origin rejected, `413` payload cap) |
| `FIX-05` | `AUD-05` (**HIGH**) | `cloudflare/worker.js` | Fixed argument order in `POST /api/v1/action-centre/cases/:caseId/reminders` from `(actionStore, ownerKey, caseId, body)` to `(ownerKey, caseId, body || {}, actionStore)` with `404` when case is missing or owned by another user. | `tests/haq-security-audit.test.js` (`201` for owner, `404` cross-user) |
| `FIX-06` | `AUD-06` (**HIGH**) | `backend/server.js` | Added `aiLimiter` (`25 req/min`) on `/api/v1/guide`, `/api/v1/decision/analyze`, `/api/v1/knowledge/discover`, and `/api/v1/retrieval/research`; added explicit `413` handler for `entity.too.large`. | `tests/haq-security-audit.test.js` (`429` after rapid AI requests, `413` >64KB payload) |
| `FIX-07` | `AUD-07` (**MEDIUM**) | `backend/src/routes/firebase.js` | Enabled `checkRevoked: true` on `DELETE /api/v1/firebase/account` so revoked Firebase ID tokens cannot trigger cascade deletion. | Code inspection (`backend/src/firebase/authMiddleware.js` + `firebase.js`); `tests/haq-firebase-backend.test.js` passes |
| `FIX-08` | `AUD-08` (**MEDIUM**) | `backend/server.js` | Enabled explicit `helmet` `contentSecurityPolicy` (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, plus Google Fonts / Firebase / Google OAuth allowlists). | `tests/haq-security-audit.test.js` (verifies `Content-Security-Policy` header on `/api/v1/health`) |
| `FIX-09` | `AUD-09` (**MEDIUM**) | `backend/package.json`, `cloudflare/worker.js`, `frontend/package.json` | Upgraded `zod` to `^4.6.7` (updated `z.record(z.string(), z.any())` in `worker.js`) and added `"overrides": { "@grpc/grpc-js": ">=1.13.6" }` in `frontend/package.json`. | `npm --prefix backend audit --omit=dev` (0 vulns), `npm --prefix frontend audit --omit=dev` (0 vulns), `npm test` (70/70) |
| `FIX-10` | `AUD-10` (**LOW**) | `firestore.rules` | Enforced `storagePath.matches('^cases/' + request.auth.uid + '/' + caseId + '/[^/]+$')` and `!storagePath.matches('.*\\.\\..*')` on `cases/{caseId}/documents/{docId}` `create` and `update`. | `tests/haq-firebase-backend.test.js` (6/6 passed); emulator dry-run deferred (`firebase` CLI absent) |
| `FIX-11` | `AUD-11` (**LOW**) | `.env` (gitignored) | Rotated local `HAQ_ADMIN_TOKEN` to a 64-hex-char cryptographic random value. | Verified length `64` without printing secret |
| `FIX-12` | `AUD-04` (Ops) | `cloudflare/schema.sql`, `cloudflare/worker.js` | Added `rate_limits` table and atomic D1 `INSERT ... ON CONFLICT ... RETURNING count` rate limiter in `checkRateLimit()` with isolate-memory fallback. | `tests/haq-security-audit.test.js` (mock D1 `rate_limits` returns `429` after 25 AI requests) |

---

## Regression & Build Verification

- `npm --prefix backend audit --omit=dev`: **0 vulnerabilities**.
- `npm --prefix frontend audit --omit=dev`: **0 vulnerabilities**.
- `node --test tests/haq-security-audit.test.js`: **4/4 tests passed** (covering Express auth/admin, Action Centre cross-user isolation, CSP header, 64KB `413`, `429` AI rate limit, prompt-injection safety non-override, and Cloudflare Worker fail-closed auth, OAuth CSRF, headers/CORS, 64KB cap, D1 rate limit, and case/reminder isolation).
- `npm test` (`HAQ_DISABLE_LIVE_AI=true`): **70/70 existing tests passed**, 0 failed, 0 skipped.
- `npm run build:frontend`: **Succeeded** (`tsc -b && vite build`).
- `node scripts/build-cloudflare.mjs`: **Succeeded** (`cloudflare/dist/worker.js`, 1801.8 KB).
