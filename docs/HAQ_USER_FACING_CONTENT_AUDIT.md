# HAQ — User-Facing Content & Exposure Audit

## 1. Audit Scope

Inspected all citizen-facing screens, authentication flows, client API wrappers, Express routes, and Cloudflare Worker handlers across `frontend/src/`, `backend/src/`, and `cloudflare/worker.js` to remove technical, developer-oriented, or internal infrastructure text while preserving every legal citation, verification warning, privacy guarantee, and emergency helpline (`112`, `181`, `1930`, `15100`).

## 2. Categories of Unwanted Text Identified

| Category | Observed Examples Before Cleanup | Files Affected |
| --- | --- | --- |
| **Environment Variable & Worker Secret Leaks** | `"Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to Cloudflare Worker secrets"`, `"Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and AUTH_SESSION_SECRET"` | [AccountAuthCard.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/AccountAuthCard.tsx), [GoogleLoginModal.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/GoogleLoginModal.tsx), [SignInPage.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/SignInPage.tsx), [AuthContext.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/auth/AuthContext.tsx), [googleAuth.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/backend/src/routes/googleAuth.js), [worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js) |
| **Database & Infrastructure Jargon** | `"Cloudflare D1 Storage"`, `"Synced to Cloud (D1)"`, `"(localStorage active)"`, `"(store: false on Gemini Live)"` | [AccountAuthCard.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/AccountAuthCard.tsx), [CasesView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/CasesView.tsx), [SettingsView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/SettingsView.tsx), [SignInPage.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/SignInPage.tsx) |
| **Internal AI & Voice Acronyms** | `"Gemini AI + Verified Sources"`, `"AI Mode: Gemini Live"`, `"AI Mode: Local Fallback"`, `"Voice Playback (TTS)"`, `"Browser STT ready"`, `"BHASHINI ULCA configured"` | [GuidanceView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/GuidanceView.tsx), [SettingsView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/SettingsView.tsx) |
| **Developer Validation & Response Errors** | `"Invalid guidance response shape from Haq server."`, `"Unexpected retrieval search format returned by Haq server."`, raw Zod `err.message` JSON arrays | [client.ts](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/api/client.ts), [actionCentre.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/backend/src/routes/actionCentre.js), [worker.js](file:///c:/Users/mridu/Documents/hack/hackathon--md/cloudflare/worker.js) |

## 3. Content Intentionally Retained

- All Indian legal statutes, official government portal links, verification timestamps, and honesty notices (`Important Limitation` on unverified states).
- All 24x7 helpline links (`112`, `181`, `1098`, `1930`, `14567`, `15100`).
- Clear privacy disclosures stating chats are never saved on servers, sensitive identifiers (Aadhaar, PAN, phone, OTP, bank account) are redacted before external AI assistance, and local device storage is unencrypted on shared devices.
- Operator-only `/admin` notices (`HAQ_ADMIN_TOKEN`) inside the isolated admin console (`/admin`), which never render on public citizen screens.
