# HAQ — Google Login Gate Implementation Summary

## 1. Overview

This implementation locks personal cloud-storage operations in Haq behind verified Google OAuth 2.0 sessions (`haq_session` HTTP-only cookies) backed by Cloudflare Workers and Cloudflare D1, while keeping public legal guidance, emergency helplines, the authority directory, source verification, and stateless draft preview accessible without authentication.

No Firebase packages or external storage backends were introduced. All production persistence continues through Cloudflare D1 (`citizen_cases`, `google_users`) and offline-first browser `localStorage` for guest/offline state.

## 2. Backend & Cloudflare Worker Changes (Part A)

- **Removed unauthenticated token fallback (`x-citizen-token`):**
  - [backend/src/routes/googleAuth.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/backend/src/routes/googleAuth.js): `requireCitizenIdentity()` now strictly enforces a verified HMAC-signed `haq_session` cookie. Unauthenticated, missing, expired, tampered, or `x-citizen-token`-only requests receive `401` with `{ code: "GOOGLE_AUTH_REQUIRED" }`.
  - [cloudflare/worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js): `/api/v1/action-centre/cases*` and `/api/v1/action-centre/drafts/prepare` no longer accept `x-citizen-token` for private case access/mutation; all `/action-centre/cases*` routes require `getGoogleSession(request, env)?.sub`.
- **Origin-based CSRF protection on state-changing routes:**
  - [backend/src/routes/googleAuth.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/backend/src/routes/googleAuth.js): Added `isCsrfOriginValid(req)` / `verifyCsrfOrigin` enforced on `POST /api/v1/auth/logout` and all mutating `/api/v1/action-centre/cases*` methods (`403 CSRF_ORIGIN_MISMATCH` on cross-site `Origin`, `Referer`, or `Sec-Fetch-Site: cross-site`).
  - [cloudflare/worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js): Added equivalent `isCsrfOriginValid(request, env, url, method)` checks on `POST /api/v1/auth/logout` and mutating `/api/v1/action-centre/cases*` requests.
- **Idempotent guest-case cloud sync endpoint (`POST /api/v1/action-centre/cases/sync`):**
  - [backend/src/actionCentre/caseManager.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/backend/src/actionCentre/caseManager.js): Added optional `client_case_id` support and `ActionCentreStore.syncGuestCases(ownerKey, rawCases, existingCases)` which deduplicates against existing `case_id`/`client_case_id` records for the same owner and mints fresh server `CASE-...` IDs so client IDs cannot collide across users.
  - [backend/src/routes/actionCentre.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/backend/src/routes/actionCentre.js) and [cloudflare/worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js): Exposed `POST /api/v1/action-centre/cases/sync` backed by `ActionCentreStore` (Express) and D1 `d1ListCases` / `d1UpsertCase` (Cloudflare Worker).

## 3. Frontend Authentication & Storage UX (Part B)

- **Dedicated Sign-In screen (`/signin`):**
  - [frontend/src/components/SignInPage.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/SignInPage.tsx), [frontend/src/types.ts](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/types.ts), [frontend/src/App.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/App.tsx): Added `/signin` routing with `"Sign in to Haq"`, `"Continue with Google"`, `"Return to Haq without signing in"`, signed-in account actions, and clear scope cards.
- **Scenario-specific login modals:**
  - [frontend/src/components/GoogleLoginModal.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/GoogleLoginModal.tsx) and [frontend/src/auth/AuthContext.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/auth/AuthContext.tsx): Added `AuthScenario` (`create_case`, `save_document`, `access_cases`, `restore_cases`, `general`) with tailored titles/secondary actions (`Not Now` for case creation, `Cancel` for document/storage actions), a link to open `/signin`, and full cleanup (`clearPendingAction`) on dismissal.
  - Updated triggers across [frontend/src/App.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/App.tsx), [frontend/src/components/CasesView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/CasesView.tsx), [frontend/src/components/ChecklistView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/ChecklistView.tsx), [frontend/src/components/DraftModal.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/DraftModal.tsx), and [frontend/src/components/DraftWorkspace.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/DraftWorkspace.tsx).
- **Post-login case-creation transition & explicit guest-case sync consent:**
  - [frontend/src/storage/pendingSave.ts](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/storage/pendingSave.ts) and [frontend/src/components/CasesView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/CasesView.tsx): Returning from Google sign-in after clicking `New Case` opens the blank-case creation form (`open_create_case_form`) instead of auto-creating an incomplete case.
  - [frontend/src/api/client.ts](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/api/client.ts) and [frontend/src/storage/casesStore.ts](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/storage/casesStore.ts): Added `syncGuestCasesToServer`, `markCasesSyncedFromResults`, and `client_case_id` deduplication in `mergeServerCases`. Unsynced local guest cases stay `Local Only` until explicitly approved via `"Sync Local Cases to Cloud"`; failed sync preserves local data and surfaces `"Retry Sync"`, while synced cases display `"Synced to Cloud (D1)"`.

## 4. Document Storage Scope & Known Limitations

- Haq currently tracks document checklist statuses and saved text drafts; it does not have a Cloudflare R2/D1 binary file upload bucket backend. Binary ID scans or file uploads are intentionally not collected or stored on servers.
