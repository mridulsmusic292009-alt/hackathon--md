# Haq (हक़) — Indian Public-Service UI/UX Design Audit

**Date:** 2026-11-26  
**Scope:** Pre-redesign & iterative live Chromium audit across `360, 390, 430, 768, 1024, 1440px` in Hindi (`hi`) and English (`en`), anchored on the user-supplied mobile reference mockup and ordinary Indian citizen usability needs.

---

## 1. Why the Prior Interface Fell Short for Ordinary Citizens

| Area | Prior Observation | Impact on First-Time / Low-Tech Citizens | Redesign Resolution |
|---|---|---|---|
| **Visual Tone & Palette** | Dark high-contrast/amber-heavy perception and heavy boxed navigation pills felt technical and dense rather than calm and institutional. | Felt intimidating to users expecting a familiar light Indian public-service app (UMANG / DigiLocker / myScheme clarity). | Switched default canvas to `#F5F7FA`, cards to `#FFFFFF`, primary navy `#173B63`, secondary blue `#28649A`, muted teal `#28766B`, restrained saffron `#D69A35` active underline only. |
| **Homepage Hierarchy** | Large promotional heading (`"Citizen Rights & Public-Service Assistance"`), full-width privacy notice, supported-issues accordion, and non-emergency alert all sat **above** the problem input. | Citizens had to scroll past 4 informational blocks before seeing where to write or speak their problem. | Replaced with simple `"आज हम आपकी क्या मदद कर सकते हैं?"` / `"How can we help you today?"`, placed the problem-entry card first, and moved `How Haq works`, `Emergency 112`, and `Privacy` cleanly below. |
| **Header & Navigation** | 6 heavy boxed pill buttons in a second row on desktop; hamburger drawer hid all destinations on mobile. | Heavy visual clutter on desktop; mobile users could not see `My Cases`, `Documents`, `Services`, `Help`, or `Settings` at a glance. | Desktop uses quiet underline tabs with a `#D69A35` active indicator; mobile uses a labelled fixed bottom navigation bar (`होम`, `मामले`, `दस्तावेज़`, `सेवाएं`, `सहायता`, `सेटिंग`) plus a single accessibility toggle in the header. |
| **Category Discovery** | Text-only starter sentences inside the intake card. | Harder to scan quickly for everyday problems. | Added 8 optional visual category tiles (`परिवार और सुरक्षा`, `सरकारी योजनाएं`, `नौकरी और वेतन`, `पुलिस और साइबर शिकायत`, `जमीन और संपत्ति`, `शिक्षा और छात्रवृत्ति`, `बैंक और उपभोक्ता समस्याएं`, `स्वास्थ्य और पेंशन`) that pre-fill an editable example without locking users into categories. |
| **Hindi Typography** | Devanagari `.text-xs` / `.text-sm` rendered visually smaller and tighter than English at the same rem size. | Secondary hints and buttons felt cramped in Hindi. | Prioritized `"Noto Sans Devanagari"` first in `--haq-font-sans` and lifted `html[lang="hi"] .text-xs` (`0.8125rem` / `1.55`) and `.text-sm` (`0.9375rem` / `1.65`). |

---

## 2. Iterative Browser Defects Caught & Fixed During Redesign

Visual inspection of real Chromium renders in `docs/screenshots/redesign/` caught four concrete defects on Pass 1, all fixed and re-verified on Pass 2:

1. **Header Brand Truncation at `360px` (`hi-360-home.png`):** `"हक़ (Haq)"` clipped to `"हक़ (..."` alongside `112`, language button, and accessibility icon. Fixed by showing compact `"हक़"` / `"Haq"` below `400px` and hiding the redundant `Globe` icon below `400px`.
2. **Mid-Word Wrap in `360px` Bottom Navigation (`en-360-home.png`):** `"Documents"` wrapped as `"Docume / nts"`. Fixed by using `shortEn="Docs"` and `shortEn="Cases"` (`shortHi="मामले"`) while preserving full accessible `aria-label` names.
3. **Primary Submit CTA Below the Fold on Mobile (`hi-390-home.png`, `en-360-home.png`):** `rows={5}` textarea + state dropdown + Guided Helper pushed `"अगला कदम समझें"` / `"Get Action Plan"` off-screen. Fixed by using `rows={3}`, placing Submit + Voice directly below the textarea, and placing `State / Area` + `Guided Helper` beneath them inside the same card.
4. **Heavy All-Red Helpline Wall in Directory (`hi-1440-directory.png`):** 6 stacked solid-crimson buttons competed visually. Fixed by keeping `112` as the single solid crimson CTA, `15100` in soft safe-green, and secondary helplines (`181`, `1098`, `14567`, `1930`, `1090`) as clean bordered white cards with deep crimson text.

---

## 3. Verified Guardrails Preserved

- Zero government emblems, Ashoka Chakras, tricolour gradients, or fake `"Government Verified"` claims.
- Clear independent-platform and non-lawyer disclosures retained on Home (`HomeInfo.tsx`) and Settings (`SettingsView.tsx`).
- All existing backend/frontend capabilities preserved unchanged (Gemini AI, local RAG, 41 official sources, 29 directory contacts, PII redaction, safety routing, 10 drafts, My Cases, Checklists, Voice STT/TTS, High Contrast, `A/A+/A++` scaling, PWA).
