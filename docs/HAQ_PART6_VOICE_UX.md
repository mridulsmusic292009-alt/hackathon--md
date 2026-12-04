# HAQ 2.0 Part 6B — Voice Input & Fallback UX

## Objective
Make voice interaction approachable for citizens with lower literacy or mobile comfort while keeping typing always first-class, never making voice mandatory, and being explicit about privacy.

## What Was Implemented
1. **Browser Speech-to-Text with Instant Typed Fallback (`frontend/src/components/IntakeBar.tsx`, `frontend/src/speech/adapter.ts`)**:
   - Uses Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) cleanly when supported in the browser, allowing Hindi or English voice input.
   - Provides an explicit **`Switch to typing`** control while listening and preserves typed fallback (`textarea`) at all times.
   - Handles recognition failures (`network`, `not-allowed`, unsupported browsers) with dismissible, plain-language notices rather than blocking form submission.
   - Prompts citizens to confirm or edit what Haq heard before submitting (`Please confirm Haq heard you accurately`).

2. **Transparent Voice Capabilities & Privacy Disclosure (`frontend/src/components/IntakeBar.tsx`, `frontend/src/components/SettingsView.tsx`)**:
   - Fetches `GET /api/v1/expansion/voice-capabilities` (`fetchVoiceCapabilities()` in `frontend/src/api/client.ts`) in Settings (`Supported Languages & Voice Capabilities`).
   - Surfaces clear citizen-facing policies matching `backend/src/expansion/voiceAndBandwidth.js`:
     - **`Typed input always available`** (no voice lock-in).
     - **`No voice recordings stored`** (`"Voice audio is never stored on Haq servers — you can switch to typing above anytime."` / हिन्दी: `"आवाज़ की रिकॉर्डिंग हक़ के सर्वर पर सहेजी नहीं जाती — आप कभी भी ऊपर टाइप कर सकते हैं।"`).
   - Never requests background microphone monitoring or stores raw audio in `localStorage` or on Haq servers.

## Verification
- Automated E2E (`tests/e2e/specs/part1b-universal-frontend.e2e.mjs` Test 10 & `tests/e2e/specs/part6b-expansion-readiness.e2e.mjs` Test 4): Verified mocked Web Speech API transcript confirmation flow and Settings Voice Capabilities card.
- Live Chromium check (`http://localhost:4021`): Verified privacy copy, `"Switch to typing"` control, and graceful error fallback notice when headless browser STT encounters a network error.
