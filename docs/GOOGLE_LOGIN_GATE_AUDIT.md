# HAQ — Google Login Gate & Authentication Audit

## 1. Current Infrastructure & Stack

Haq runs on a Cloudflare-native production stack with a local Express development/test parity server:

- **Hosting & Backend APIs:** Cloudflare Workers (`cloudflare/worker.js`, built to `cloudflare/dist/worker.js` via `wrangler.jsonc` with `run_worker_first: ["/api/*"]`), paired with `backend/server.js` for Express tests and local runtime.
- **Persistent Cloud Storage:** Cloudflare D1 (`DB` binding / `haq-db`, `cloudflare/schema.sql`), storing `citizen_cases(case_id, owner_key, data_json, updated_at)`, `admin_state`, `google_users`, and `rate_limits`.
- **Session & Identity:** Google OAuth 2.0 implemented directly in `cloudflare/worker.js` and `backend/src/routes/googleAuth.js` using HMAC-signed `haq_session` cookies (`/api/v1/auth/google/start`, `/api/v1/auth/google/callback`, `/api/v1/auth/me`, `/api/v1/auth/logout`).
- **Offline-First Client Storage:** Browser `localStorage` (`frontend/src/storage/casesStore.ts`) stores guest/local cases and drafts; `sessionStorage` (`frontend/src/storage/pendingSave.ts`) preserves pending actions across redirects.

## 2. Existing Authentication & Case Endpoints

| Endpoint | Current Behavior | Notes |
| --- | --- | --- |
| `GET /api/v1/auth/google/start` | Redirects to Google OAuth consent screen (`popup` or `redirect` mode) | Sanitized `returnTo` |
| `GET /api/v1/auth/google/callback` | Verifies state, exchanges code, sets `haq_session` cookie | Upserts `google_users` in D1 |
| `GET /api/v1/auth/me` | Returns `{ authenticated, user }` from `haq_session` | Excluded from general Express rate limit |
| `POST /api/v1/auth/logout` | Clears `haq_session` cookie | Currently lacks `Origin` CSRF validation |
| `/api/v1/action-centre/cases*` | Lists, creates, updates, deletes private cases (`owner_key` scoped) | Currently falls back to `x-citizen-token` if `haq_session` is absent |

## 3. Audit Findings & Gaps

1. **Non-Google Fallback on Private Case Storage (`x-citizen-token`):**
   - Both `cloudflare/worker.js` (`subPath.startsWith('/action-centre/cases')`) and `backend/src/routes/googleAuth.js` (`requireCitizenIdentity`) currently accept an unauthenticated `x-citizen-token` header (>= 16 chars) when `haq_session` is missing.
   - **Impact:** Anyone supplying an arbitrary `x-citizen-token` can read/write private D1 cases without Google authentication.
2. **Missing CSRF Origin Validation on Mutating Cookie-Authenticated Routes:**
   - `POST /api/v1/auth/logout` and mutating `/api/v1/action-centre/cases*` routes (`POST`, `PATCH`, `DELETE`) do not enforce `Origin` validation against the host origin.
3. **No Dedicated Idempotent Guest-Case Migration Endpoint:**
   - No `POST /api/v1/action-centre/cases/sync` endpoint exists to atomically merge guest `localStorage` cases into the signed-in user's D1 `owner_key` without duplicates or cross-owner collisions.
4. **Frontend UX & Sign-In Flow Gaps:**
   - No dedicated `/signin` view (`SignInPage.tsx`) exists with `"Sign in to Haq"` and `"Return to Haq without signing in"`.
   - `GoogleLoginModal.tsx` and `AuthContext.tsx` lack scenario-specific titles/copy (`create_case`, `save_document`, `access_cases`, `restore_cases`).
   - Returning from login after clicking New Case needs to open the case-creation form cleanly (`open_create_case_form`) instead of silently creating an incomplete case.
   - `CasesView.tsx` needs explicit user-consent guest-case migration controls (keep local, sync on explicit approval, Retry on failure, preserve local on failure) and per-case `Synced to Cloud (D1)` vs `Local Only` badges.
5. **Document Storage Scope:**
   - Haq currently tracks document checklists (checklist completion state) and text drafts (`draft` workspace), not binary file/bucket uploads in Cloudflare R2/D1. `POST /api/v1/action-centre/drafts/prepare` remains public/stateless; saving documents/drafts or checklists to personal storage requires Google login.

## 4. Target Architecture

- Keep Cloudflare Workers + Cloudflare D1 + Google OAuth (`haq_session`) untouched as the sole auth and cloud database stack (zero Firebase, zero new storage providers).
- Enforce `haq_session`-only auth on all `/api/v1/action-centre/cases*` endpoints (`401 GOOGLE_AUTH_REQUIRED`), plus `Origin` CSRF validation (`403 CSRF_ORIGIN_MISMATCH`) on mutating routes and `/api/v1/auth/logout`.
- Add `POST /api/v1/action-centre/cases/sync` in both Express (`caseManager.js` + `actionCentre.js`) and `cloudflare/worker.js`.
- Upgrade frontend `AuthContext`, `GoogleLoginModal`, `SignInPage`, `CasesView`, `ChecklistView`, `casesStore`, and `pendingSave` to deliver clean login gating and explicit guest-to-cloud sync.
