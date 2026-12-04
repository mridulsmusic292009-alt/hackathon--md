# HAQ 2.0 — Part 6A Voice & Low-Bandwidth Architecture

**Module:** `backend/src/expansion/voiceAndBandwidth.js` (`createSpeechOrchestrator`, `buildLowBandwidthResponse`)  
**Endpoints:** `GET /api/v1/expansion/voice/capabilities`, `POST /api/v1/expansion/voice/transcribe`, `GET /api/v1/expansion/jurisdictions?page=&page_size=&compact=true`

---

## 1. Modular Speech Adapters & Graceful Fallback

- Supports pluggable `browser_web_speech`, `bhashini_ulca_adapter` (configured via `BHASHINI_API_KEY` and `BHASHINI_USER_ID`), and deterministic `typed_fallback`.
- If BHASHINI credentials are absent, browser speech is unsupported, or an upstream speech API fails, `transcribe()` returns `{ ok: false, adapter_used: 'typed_fallback', fallback_mode: 'typed_input', voice_recording_stored: false }`.
- Voice recordings are **never** written to disk or permanent storage (`stores_voice_recordings: false`).

---

## 2. Low-Bandwidth Optimizations

- `buildLowBandwidthResponse()` adds deterministic pagination (`page`, `page_size`) and strips bulky arrays/long text (`compact: true`).
- Public reference routes (`/jurisdictions`, `/coverage`, `/languages`) set `Cache-Control: public, max-age=300` (`cache_policy: 'public_safe_only'`); sensitive voice and private endpoints set `Cache-Control: no-store` (`private_no_store`).
