# Haq (हक़) — UI Redesign Implementation Report

**Date:** 2026-11-26  
**Repository:** `c:\Users\mridu\Documents\hack\hackathon--md` (branch `mridul`)

---

## 1. Summary of Changes Implemented

1. **Light Institutional Token System (`frontend/src/index.css`, `frontend/index.html`, `frontend/vite.config.ts`):**
   - Replaced warm-stone/terracotta palette with `#F5F7FA` canvas, `#FFFFFF` cards, `#173B63` navy primary, `#28649A` secondary blue, `#28766B` muted teal, `#D69A35` restrained saffron active-tab accent, `#247344` success, `#946000` warning, and `#B42318` danger.
   - Preserved full `.high-contrast` dark accessibility theme (`#000000` bg, `#FACC15` primary with `#000000` ink).
   - Added Devanagari optical size lift (`html[lang="hi"] .text-xs/.text-sm`), `scroll-padding-top: 5.5rem`, and updated PWA `theme_color` (`#173B63`) & `background_color` (`#F5F7FA`).
2. **Header & Responsive Navigation (`frontend/src/components/AccessibilityBar.tsx`, `frontend/src/components/ui/NavItem.tsx`):**
   - Simplified desktop navigation to quiet underline tabs (`Home`, `My Cases`, `Documents`, `Services`, `Help & Sources`, `Settings` / `होम`, `मेरे मामले`, `दस्तावेज़`, `सेवाएं`, `सहायता और स्रोत`, `सेटिंग्स`).
   - Added a labelled mobile bottom navigation bar (`variant="bottom"`, `min-h-[56px]`) and replaced the mobile hamburger drawer with a single compact accessibility panel (`haq-a11y-panel`) for `A/A+/A++`, High Contrast, and Clear.
   - Prevented `360px` header truncation and bottom-nav mid-word wrapping (`shortEn`: `Cases`, `Docs`; compact brand below `400px`).
3. **Citizen-First Homepage (`frontend/src/App.tsx`, `frontend/src/components/IntakeBar.tsx`, `frontend/src/components/HomeInfo.tsx`):**
   - Replaced dense top notices with a direct welcome (`"आज हम आपकी क्या मदद कर सकते हैं?"` / `"How can we help you today?"`) followed immediately by the main problem-entry card.
   - Kept **Type problem (`rows={3}`)** + **Submit (`अगला कदम समझें` / `Get Action Plan`)** + **Voice (`बोलकर बताएं` / `Tap to Speak`)** above the fold on `360px` and `390px` smartphones, with `State / Area` and optional `Guided Helper` neatly tucked below inside the card.
   - Added 8 optional everyday category tiles (`परिवार और सुरक्षा` through `स्वास्थ्य और पेंशन`) that pre-fill editable examples without restricting open-ended input.
   - Created `HomeInfo.tsx` containing the 3-step `How Haq works` guide, dedicated `Need immediate emergency help? Call 112` card (`181`, `1098`, `1930` links), and concise independent-platform & expandable privacy disclosure.
4. **Cross-Screen Visual Harmony (`frontend/src/components/DirectoryView.tsx`, `frontend/src/components/ui/AlertBanner.tsx`):**
   - Lightened `AlertBanner` borders (`border` instead of heavy `border-2`) and calmed `DirectoryView`'s helpline strip so `112` is the sole solid-crimson CTA while secondary helplines render as clean bordered cards.
   - All 8 screens (`Home`, `Guidance`, `DraftModal`, `My Cases`, `Documents`, `Services/Directory`, `Help & Sources`, `Settings`) inherit the updated tokens and primitives automatically.
5. **Browser Visual Capture & E2E Updates (`tests/e2e/capture.mjs`, `tests/e2e/helpers/ui.mjs`):**
   - Updated `TAB_PATTERNS` in `tests/e2e/helpers/ui.mjs` for the plain-language `Services` (`सेवाएं`) and `Help & Sources` (`सहायता`) labels.
   - Added `tests/e2e/capture.mjs` to capture full-page and viewport screenshots + live DOM/a11y audits across `360, 390, 430, 768, 1024, 1440px` in Hindi and English.

---

## 2. Preserved Functionality & Privacy Boundaries

- Zero backend code modified; Gemini AI, local JSON RAG (`41` sources, `29` contacts), PII redaction, deterministic safety routing, 10 reviewable drafts, browser-local `My Cases` / `ChecklistView`, Voice STT/TTS, and PWA service worker remain intact.
- Zero secrets in frontend bundle (`DIST_SECRET_HITS=0`); `.env` ignored; `halo.py` untouched (`0` bytes).
