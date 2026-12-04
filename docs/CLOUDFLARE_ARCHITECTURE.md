# Haq (हक़) — Cloudflare Architecture: Google Login & Storage

**Live URL:** https://haq.haq-citizen.workers.dev  
**Cost:** ₹0/month (Cloudflare Workers Free Tier + D1 Free Tier, zero Firebase)

---

## 1. Hosting & Routing (`wrangler.jsonc` + `cloudflare/worker.js`)
- **Frontend PWA (`frontend/dist`):** Served via **Cloudflare Workers Static Assets** (`env.ASSETS`) with `not_found_handling: "single-page-application"`.
- **Backend API (`/api/v1/*`):** Routed to [worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js) (`run_worker_first: ["/api/*"]`), bundled with [build-cloudflare.mjs](file:///c:/Users/mridu/Documents/hack/hackathon--md/scripts/build-cloudflare.mjs) and embedded `legal-knowledge/*.json` files.
- **Public vs. Protected Access:** Normal legal search, guidance (`/guide`), directory, and drafts work **without login**. Login is only needed to sync/restore private cases across devices.

---

## 2. Google Login (OAuth 2.0 in Cloudflare Worker)
Google Sign-In runs directly in [worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js) without Firebase:

1. **Start (`/api/v1/auth/google/start`):** Redirects to `accounts.google.com/o/oauth2/v2/auth` (`openid email profile`) with an HMAC-SHA256 signed `state` token.
2. **Callback (`/api/v1/auth/google/callback`):**
   - Verifies `state` and exchanges `code` at `oauth2.googleapis.com/token`.
   - Fetches user profile (`sub`, `email`, `name`, `picture`) from `openidconnect.googleapis.com/v1/userinfo`.
   - Upserts the user into D1 `google_users`.
   - Sets a 30-day HMAC-SHA256 signed `HttpOnly; Secure; SameSite=Lax` cookie (`haq_session`).
3. **Session Check & Logout (`/api/v1/auth/me`, `/api/v1/auth/logout`):** Verifies or clears `haq_session`.
4. **Encrypted Secrets:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SESSION_SECRET`, `GEMINI_API_KEY`, and `HAQ_ADMIN_TOKEN` are stored as encrypted Cloudflare Worker secrets (never in Git).

---

## 3. Storage Management (Cloudflare D1 + Browser `localStorage`)

### A. Cloudflare D1 (`haq-db`, APAC) — [schema.sql](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/schema.sql)
| Table | Purpose | Isolation / Key |
| :--- | :--- | :--- |
| `citizen_cases` | User cases, action plans, reminders | `owner_key` = SHA-256(`google:<sub>`) or guest token |
| `google_users` | Signed-in Google profile metadata | `sub` (Google User ID) |
| `admin_state` | `/admin` sources, documents, ingestion jobs | `key = 'collection_snapshot'` |

### B. Hybrid Sync Flow (Offline-First + Cloud Backup)
1. **Browser `localStorage` (`casesStore.ts`):** Keeps `cases:v1` locally so **My Cases** opens instantly even offline.
2. **Cloud Sync (`App.tsx` + `CasesView.tsx`):**
   - **On Sign-In / Load:** `App.tsx` calls `GET /api/v1/auth/me` and `GET /api/v1/action-centre/cases`, then merges D1 cases into `localStorage` (`mergeServerCases`).
   - **On Create / Update / Delete / Reminder:** Changes sync to D1 (`POST`, `PATCH`, `DELETE /api/v1/action-centre/cases`) using the `haq_session` cookie.
   - **Strict Ownership:** Every D1 query filters `WHERE owner_key = ?` so users can never access each other's cases.
3. **Privacy Rule:** Citizen chat/guidance conversations are **never** stored in D1, and sensitive PII (Aadhaar, phone, PAN, bank accounts) is redacted before AI calls.
