# HAQ — Frontend User-Facing Text Cleanup Summary

## 1. Account & Authentication Screens
- **[AccountAuthCard.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/AccountAuthCard.tsx):**
  - `"Cloudflare D1 Storage"` → `"Cloud Backup"` (`"क्लाउड बैकअप"`).
  - `"Google + Cloudflare D1 Active"` → `"Google Sync Active"` (`"Google सिंक सक्रिय"`).
  - Removed `"in Cloudflare D1"` from citizen guidance/restore copy.
  - Replaced `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `Cloudflare Worker secrets` instructions with `"Google sign-in is temporarily unavailable."` (`"Google साइन-इन अभी अस्थायी रूप से उपलब्ध नहीं है।"`).
- **[GoogleLoginModal.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/GoogleLoginModal.tsx), [SignInPage.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/SignInPage.tsx), [AuthContext.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/auth/AuthContext.tsx):**
  - Replaced unconfigured OAuth secret-name notices (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SESSION_SECRET`) with `"Google sign-in is temporarily unavailable. Please try again later."` (`"Google साइन-इन अभी अस्थायी रूप से उपलब्ध नहीं है। कृपया बाद में पुनः प्रयास करें।"`).
  - Replaced `"in Cloudflare D1"` in `/signin` subtitle with `"in your private account"` (`"अपने निजी खाते में"`).

## 2. My Cases & Sync Experience
- **[CasesView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/CasesView.tsx):**
  - Case badges: `"Synced to Cloud (D1)"` → `"Synced to Cloud"` (`"क्लाउड पर सिंक"`).
  - Sync & restore confirmations: removed `"Cloudflare D1"` (e.g., `"Synced N local case(s) to your account."`, `"Restored N saved case(s) from your account."`).
  - Privacy notices: removed `(localStorage)` and `Cloudflare D1` references; rewrote `"in-memory fallback"` to `"temporary in-memory mode"`.

## 3. Guidance, Settings & Error Messages
- **[GuidanceView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/GuidanceView.tsx):**
  - `"Gemini AI + Verified Sources"` → `"Verified Official Sources"` (`"सत्यापित आधिकारिक स्रोत"`).
  - `"Curated Local Verified Mode"` → `"Curated Official Sources"` (`"स्थानीय सत्यापित स्रोत"`).
- **[SettingsView.tsx](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/components/SettingsView.tsx):**
  - `"Voice Playback (TTS)"` → `"Read Aloud"` (`"सुनकर समझें"`).
  - `"Browser STT ready"` / `"Browser STT unavailable"` → `"Voice input ready"` / `"Voice input unavailable"`.
  - `"BHASHINI ULCA configured"` → `"Enhanced Indian voice support active"` (`"भारतीय भाषा आवाज़ सहायता सक्रिय"`).
  - Removed `(store: false on Gemini Live)`, `Gemini AI`, `localStorage active`, `AI Mode: Gemini Live`, and `AI Mode: Local Fallback` jargon in favor of plain citizen-facing privacy and status labels (`"Live Legal Guidance Active"`, `"Verified Local Guidance Active"`).
- **[client.ts](file:///c:/Users/mridu/Documents/hack/hackathon--md/frontend/src/api/client.ts):**
  - Rewrote shape/validation/HTTP fallback messages (`"We couldn't generate your guidance right now. Please try again."`, `"Please sign in to access your saved cases."`, `"We could not save your local cases right now. Your cases are safe on this device."`).
