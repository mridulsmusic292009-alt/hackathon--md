# HAQ — Backend & Worker Information Exposure Audit

## 1. Environment & OAuth Configuration Exposure Removed
- **[backend/src/routes/googleAuth.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/backend/src/routes/googleAuth.js) & [cloudflare/worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js):**
  - Removed `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SESSION_SECRET`, and `Cloudflare Worker secrets` variable names from the `503` JSON response on `GET /api/v1/auth/google/start`; now returns `{ error: "Google sign-in is temporarily unavailable." }`.

## 2. Error & Schema Sanitization on Private Case APIs
- **[backend/src/routes/actionCentre.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/backend/src/routes/actionCentre.js) & [cloudflare/worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js):**
  - Added `safeClientError(err, fallback)` on `400` responses (`/drafts/prepare`, `/cases`, `/cases/sync`, `/cases/:caseId`, reminders, action plan, documents).
  - Converts raw Zod validation arrays (`err.issues`) into plain field messages (e.g., `"Please enter a valid value for title."`) and scrubs internal SQLite/D1/stack/filesystem strings (`sql`, `d1`, `sqlite`, `syntax`, `stack`, `enoent`, `econn`, `internal`) behind generic fallback text.

## 3. Gemini, Secrets & Security Boundary Verification
- **Secrets protection:** Confirmed `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SESSION_SECRET`, and `HAQ_ADMIN_TOKEN` are never serialized into citizen API payloads or frontend bundles.
- **Gemini pipeline:** `orchestrator.js`, `validator.js`, and `gemini.js` emit only schema-validated guidance structures, redacted summaries, source references, and honest limitation notes; internal system prompts, raw JSON completions, and stack traces never leave the backend.
- **Authentication & CSRF:** `/api/v1/action-centre/cases*` strictly requires verified `haq_session` cookie (`401 GOOGLE_AUTH_REQUIRED`) and same-origin validation on mutating requests (`403 CSRF_ORIGIN_MISMATCH`).
- **Admin isolation:** `/api/v1/admin/*` stays separated behind `HAQ_ADMIN_TOKEN` bearer authentication (`requireAdminAuth` in `security.js` / `worker.js`), leaving public citizen routes free of internal operator tooling.
