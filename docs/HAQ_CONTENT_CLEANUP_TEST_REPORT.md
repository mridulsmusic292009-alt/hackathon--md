# HAQ — Content & Exposure Cleanup Test Report

## 1. Automated Build & Test Verification

| Check | Command | Outcome | Notes |
| --- | --- | --- | --- |
| **Frontend + Worker Build** | `npm run build:cloudflare` | Passed (`exit 0`) | `tsc -b && vite build` (`1642 modules`); Worker bundle `1805.6 KB` (`9 knowledge files embedded`) |
| **Unit, Security & API Suite** | `npm test` | **65 / 65 passed** (`fail: 0`) | Covers REST API, OAuth cookies, CSRF, privacy PII redaction, RAG validator, safety emergencies, Part 1–6 backend suites |
| **Full Browser & API E2E Suite** | `node tests/e2e/run.mjs` | **12 / 12 specs passed** (`fail: 0`) | Includes `tier1..3` API/UI, `part1b..6b` UI specs, and updated `google-login-save-gate.e2e.mjs` (`4/4` subtests) |

## 2. Live Browser Inspection Summary (`http://localhost:4102`)

Verified using the browser subagent (`visited_origins: http://localhost:4102`, `blocked_origins: none`) across Desktop (`1280x800`), Mobile (`390x844`), English, and Hindi (`हिन्दी`):

- **Screens verified:** Homepage (`/`), Guidance (`"Landlord Deposit"` → `"Curated Official Sources"`, 5 EN / 4 HI official sources, `112` helplines, limitations), Save-to-My-Cases modal, My Cases + New Case modal, Documents (Checklist & Draft Workspace), Services (29 Directory entries + Scheme Discovery), Help & Sources (41 curated sources), Settings (`"Read Aloud"`, `"Voice input ready"`, `"Verified Local Guidance Active"`, `"Cloud Backup"`), and `/signin`.
- **Zero-leakage result:** Confirmed zero visible occurrences of `"Gemini AI"`, `"Local Fallback"`, `"GOOGLE_CLIENT_ID"`, `"AUTH_SESSION_SECRET"`, `"Cloudflare Worker"`, `"D1"`, `"localStorage"`, `"TTS"`, `"STT"`, `"BHASHINI ULCA"`, or `"Gemini Live"`.
- **Layout & Console Health:** Zero HUD console errors, zero failed (`>= 400`) HTTP requests, zero horizontal overflow across `390x844` and `1280x800`.

## 3. Remaining Non-Blocking UI Notes Observed

1. **Pre-rendered Alert Text on Mid-Error Language Switch (`/signin`):** An already-rendered Hindi error alert (`"Google साइन-इन अभी अस्थायी रूप से उपलब्ध नहीं है..."`) stays in Hindi until dismissed or retried after toggling the interface language to English.
2. **Untranslated Context Tag Tokens in Hindi Guidance:** Certain dynamic issue tags/location parentheticals (e.g., `"Employer"`, `"Landlord Or Tenant"`, `"(Lucknow)"`) remain in English inside the Hindi guidance view.
3. **Initial Hydration Toggle Timing on Homepage:** On first load of `/`, clicking the top-bar language toggle before React finished initial hydration required a second click; toggles after hydration worked cleanly.
