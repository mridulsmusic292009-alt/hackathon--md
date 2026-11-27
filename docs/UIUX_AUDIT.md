# Haq (हक़) — Comprehensive UI/UX & Accessibility Audit (`docs/UIUX_AUDIT.md`)

**Date:** 2026-11-23  
**Repository:** `c:\Users\mridu\Documents\hack\hackathon--md` (Branch: `mridul`)  
**Phase:** R1 — Phase 1 Codebase Inspection, Live Browser Audit & Defect Catalog  
**Status:** Baseline audited; zero application code modified during M1.

---

## 1. Executive Summary & Baseline State

Haq (हक़) is a bilingual (Hindi/English) Indian citizen assistance and legal-navigation platform built with React 19, Vite 6, TypeScript, Tailwind CSS v4, `lucide-react`, and `vite-plugin-pwa`, backed by an Express 4 API using stateless Gemini calls (`store: false`), pre-AI PII redaction, deterministic safety routing, and a curated local JSON knowledge base (`41` sources, `10` domains, `29` directory contacts).

While the backend legal retrieval, grounding validator, PII redaction, and API contracts are healthy and well-tested, **live Chromium inspection across 49 rendered browser states plus line-by-line frontend code audit identified 54 deduplicated UI/UX, accessibility, responsive, and state-integrity defects (`8 P0`, `31 P1`, `15 P2`)**.

### 1.1 Baseline Git, Build, Test & Health Verification

| Check | Command / Endpoint | Observed Result |
|---|---|---|
| **Git Branch** | `git branch` | `* mridul` |
| **Working Tree State** | `git status --short` | 9 untracked paths: `?? .env.example`, `?? .gitignore`, `?? README.md`, `?? backend/`, `?? docs/`, `?? frontend/`, `?? legal-knowledge/`, `?? package.json`, `?? tests/` (`.env` gitignored and untouched) |
| **Protected File (`halo.py`)** | `(Get-Item halo.py).Length` | `0` bytes (untouched) |
| **Backend Automated Tests** | `npm test` (`HAQ_DISABLE_LIVE_AI='true'`) | **`33/33` passed** (`0` failed, `0` skipped, `0` cancelled across 7 test suites in ~1.57s; zero frontend component or E2E browser tests exist) |
| **Frontend Production Build** | `npm run build:frontend` (`tsc -b && vite build`) | Exit `0` (built in `3.65s`; `dist/index.html` `0.93 kB`, `dist/assets/index-YRHFQUgi.css` `19.90 kB`, `dist/assets/index-NkgMyrDv.js` `391.15 kB`, PWA precache `7 entries / 402.79 KiB`) |
| **Backend Health Endpoint** | `GET /api/v1/health` | HTTP `200` — `{ "ok": true, "service": "haq-backend", "ai_mode": "gemini_live", "rag_store": "local_json", "verified_jurisdictions": ["IN-CENTRAL", "IN-UP", "IN-UP-LKO"], "domains_count": 10, "sources_count": 41, "directory_count": 29 }` |

### 1.2 Prior Prompt 3 Baseline vs. Untested Browser Gaps (`docs/PROMPT3_TEST_REPORT.md`)

Prompt 3 (`docs/PROMPT3_AUDIT_REPORT.md`, `docs/PROMPT3_FEATURES.md`, `docs/PROMPT3_TEST_REPORT.md`) resolved backend bugs `BUG-01` through `BUG-14`, confirmed 33/33 Node tests, verified a live `gemini-3.5-flash-lite` smoke run, and confirmed zero secret leakage in `frontend/dist/assets/*`. However, `docs/PROMPT3_TEST_REPORT.md:91` explicitly recorded that **headless Chrome DOM dumping timed out (`dom_length: 0`) and Playwright was not installed**, leaving the rendered React UI, interactive browser flows, responsive viewports, High Contrast mode, text scaling, modal focus traps, and WCAG 2.2 AA compliance **completely untested in a real browser** prior to this audit.

---

## 2. Live Browser & Static Audit Methodology

### 2.1 Live Headless Chrome CDP Inspection (49 Captured States)
A headless Chromium (`Chrome/157.0.8103.79`) CDP audit (`cdp_audit.mjs` -> `audit_results.json`) exercised the live Vite + Express stack across **49 distinct screen/viewport/language/accessibility states**:
- **Viewports measured live:** `360x800` (small mobile), `390x844` (standard mobile), `768x1024` (tablet), and `1440x900` (desktop), in both **English (`EN`)** and **Hindi (`HI`)**.
- **Accessibility stress state:** `home_hi_hc_xlarge_390` (High Contrast `.high-contrast` + `A++` text scale at `390x844` with live guidance and saved case count badge).
- **Flows exercised live:** Home (`IntakeBar`), Guided Helper expansion, live Gemini guidance submission (`"3 months unpaid salary + job threat"`), Draft Modal (`"Draft Police Report"` + `Tab`/`Escape` focus checks), My Cases (empty, populated, New Case form), Documents & Checklists, Service Directory, Official Sources, and Settings.
- **Intermediate viewport continuity analysis (`430px`, `1024px`, `1366px`):** Evaluated from measured `390px`, `768px`, and `1440px` layouts plus Tailwind breakpoints (`sm` `640px`, `md` `768px`, `lg` `1024px`, `max-w-3xl` `768px`). Because `<nav>` overflows horizontally up to `700px` in HI (`647px` in EN), `430px` large-phone viewports experience the exact same hidden horizontal nav clipping (`647–700px > 430px`) as `360px`/`390px`, while `1024px` and `1366px` constrain content inside `max-w-3xl` (`768px`) matching the `768px`/`1440px` layout behavior.

### 2.2 Statically Verified vs. Live-Tested Scope
To keep reporting strictly factual, the following areas were **inspected in source code only** (not triggered in the 49-state live CDP run):
1. `EmergencyBanner.tsx` live rendered output (immediate-danger short-circuit screen; contrast failures proved via exact inline style tokens + WCAG luminance formula).
2. Offline / HTTP `500` error fallback UI on Home, Guidance, Directory, and Sources.
3. Live microphone `SpeechRecognition` and `SpeechSynthesis` audio hardware behavior (`frontend/src/speech/adapter.ts`).
4. Browser `@media print` / Print-to-PDF rendering of `DraftModal` and `GuidanceView`.
5. `.high-contrast` live rendering on workspace/reference screens (`CasesView`, `ChecklistView`, `DirectoryView`, `SourcesView`, `SettingsView`) — mathematically proved from exact CSS classes/inline tokens.

### 2.3 Per-Screen Live Browser Telemetry (`audit_results.json`)

**Global runtime telemetry across all 49 states:**
- **`consoleErrors` (`1`):** `"Each child in a list should have a unique \"key\" prop.%s%s See https://react.dev/link/warning-keys for more information. \n\nCheck the render method of \`select\`. It was passed a child from DirectoryView."`
- **`pageErrors`:** `0` uncaught exceptions.
- **`networkFailures` (`11`):** `11x net::ERR_ABORTED` (`type: "Fetch"`) triggered by redundant abort/refetch cycles on language/tab switching in `DirectoryView` and `SourcesView`.
- **`modalCheck`:** `{"activeInsideModalOnOpen":{"activeTag":"BODY","insideDialog":false}}` (`DraftModal` fails to move focus inside `[role="dialog"]` or return focus after `Escape`).
- **`headingSkips` / `unnamedInteractive` / `nonSrClipped`:** `0` across all 49 states (note: two `.sr-only` labels on Home triggered `clippedEls` with `clientW: 1` as expected for screen-reader-only text).

| Screen / State Group (49 States) | Viewports Tested | `htmlLang` | `docScrollW` (Overflow?) | `navScrollOverflow` (`scrollW / clientW`) | Orphaned Inputs | Targets `<44px` | Contrast `<4.5:1` |
|---|---|---|---|---|---|---|---|
| `home_hi_*` (4 states) | `360`, `390`, `768`, `1440` | `"hi"` | `360` / `390` / `768` / `1425` (No) | **Yes** at `360`/`390` (`677/360`, `677/390`); No at `768`/`1440` | `0` | `9` | `0` |
| `home_en_*` (4 states) | `360`, `390`, `768`, `1440` | **`"hi"` (Wrong)** | `360` / `390` / `768` / `1425` (No) | **Yes** at `360`/`390` (`625/360`, `625/390`); No at `768`/`1440` | `0` | `9` | `0` |
| `guided_helper_en_*` (2 states) | `390`, `1440` | **`"hi"` (Wrong)** | `390` / `1425` (No) | **Yes** at `390` (`625/390`); No at `1440` | `0` | `13` | `0` |
| `home_hi_hc_xlarge_390` (1 state) | `390` (HC + `A++`) | `"hi"` | `390` (No) | **Yes** (`700/390`) | `1` (`followUpText`) | `44` | **`8`** (`1.53:1`–`3.27:1`) |
| `guidance_en_*` (4 states) | `360`, `390`, `768`, `1440` | **`"hi"` (Wrong)** | **`376` at `360vw` (+16px)**; `390`/`768`/`1425` | **Yes** at `360`/`390` (`625/360`, `625/390`) | `1` (`followUpText`) | `47` (`360`/`390`), `46` (`768`/`1440`) | **`1`** (`4.44:1` `distinction_note`) |
| `draft_modal_en_*` (3 states) | `360`, `390`, `1440` | **`"hi"` (Wrong)** | **`376` at `360vw` (+16px)**; `390`/`1425` | **Yes** at `360`/`390` (`647/360`, `647/390`) | **`7`** (6 modal + 1 `followUpText`) | `49` (`360`/`390`), `48` (`1440`) | **`1`** (underlying `4.44:1`) |
| `cases_empty_hi_390` (1 state) | `390` | `"hi"` | `390` (No) | **Yes** (`677/390`) | `0` | `11` | `0` |
| `cases_en_*` (4 states) | `360`, `390`, `768`, `1440` | **`"hi"` (Wrong)** | `360` / `390` / `768` / `1425` (No) | **Yes** at `360`/`390` (`647/360`, `647/390`) | **`11`** | `41` | `0` (default only) |
| `cases_hi_*` (2 states) | `390`, `1440` | `"hi"` | `390` / `1425` (No) | **Yes** at `390` (`700/390`) | **`9`** | `39` | `0` (default only) |
| `documents_en_*` (4 states) | `360`, `390`, `768`, `1440` | **`"hi"` (Wrong)** | `360` / `390` / `768` / `1425` (No) | **Yes** at `360`/`390` (`647/360`, `647/390`) | **`8`** | `36` | `0` (default only) |
| `documents_hi_*` (2 states) | `390`, `1440` | `"hi"` | `390` / `1425` (No) | **Yes** at `390` (`700/390`) | **`8`** | `36` | `0` (default only) |
| `directory_en_*` (4 states) | `360`, `390`, `768`, `1440` | **`"hi"` (Wrong)** | `360` / `390` / `768` / `1425` (No) | **Yes** at `360`/`390` (`647/360`, `647/390`) | **`1`** | `67` (`360`), `68` (`390`), `72` (`768`/`1440`) | `0` (default only) |
| `directory_hi_*` (2 states) | `390`, `1440` | `"hi"` | `390` / `1425` (No) | **Yes** at `390` (`700/390`) | **`1`** | `69` (`390`), `72` (`1440`) | `0` (default only) |
| `sources_en_*` (4 states) | `360`, `390`, `768`, `1440` | **`"hi"` (Wrong)** | `360` / `390` / `768` / `1425` (No) | **Yes** at `360`/`390` (`647/360`, `647/390`) | **`1`** | `51` | `0` (default only) |
| `sources_hi_*` (2 states) | `390`, `1440` | `"hi"` | `390` / `1425` (No) | **Yes** at `390` (`700/390`) | **`1`** | `51` | `0` (default only) |
| `settings_en_*` (4 states) | `360`, `390`, `768`, `1440` | **`"hi"` (Wrong)** | `360` / `390` / `768` / `1440` (No) | **Yes** at `360`/`390` (`647/360`, `647/390`) | `0` | `8` | `0` |
| `settings_hi_*` (2 states) | `390`, `1440` | `"hi"` | `390` / `1440` (No) | **Yes** at `390` (`700/390`) | `0` | `8` | `0` |

---

## 3. Deduplicated, Unified Defect Catalog

All findings from the shell/home/guidance/draft audit (`SHL-*`, `HOM-*`, `GUD-*`, `DRF-*`) and the workspace/reference/PWA audit (`WS-*`) are reconciled below into **54 unique canonical defects** (`AUD-*`), eliminating cross-screen duplication while preserving every file citation and measured detail.

### 3.1 Shell, Tokens, Storage, Speech & Global Architecture
*(Covers `App.tsx`, `index.css`, `index.html`, `AccessibilityBar.tsx`, `storage/localStore.ts`, `storage/casesStore.ts`, `api/client.ts`, `speech/adapter.ts`, `types.ts`)*

#### `AUD-SHL-01` (`P0`) — High-Contrast Mode Fails WCAG 2.2 AA Across Semantic Buttons, Badges & Emergency Links `[ref: SHL-01, WS-02]`
- **Screen / File:** Global Shell, `EmergencyBanner`, `IntakeBar`, `GuidanceView`, `DraftModal`, `CasesView`, `ChecklistView`, `DirectoryView`, `SettingsView` (`frontend/src/index.css:24-43,51-53`; `AccessibilityBar.tsx:97,201`; `EmergencyBanner.tsx:25,32,49`; `IntakeBar.tsx:200,266`; `GuidanceView.tsx:151,180,242,488,628,671`; `DraftModal.tsx:355`; `ChecklistView.tsx:293-297`; `DirectoryView.tsx:128-129,328-329`; `CasesView.tsx:287-288`; `SettingsView.tsx:238-239`; `App.tsx:338,361,369,377,385`)
- **Reproduction:** Enable High Contrast (`Contrast` toggle in `AccessibilityBar` or `SettingsView`) and inspect semantic badges, `112`/helpline CTAs, `Available` checklist toggles, and destructive wipe confirmations.
- **Observed Behavior:** `.high-contrast` overrides `--haq-accent` (`#facc15`), `--haq-safe` (`#22c55e`), and `--haq-danger` (`#ff4d4d`), while components hardcode `text-white` (`#FFFFFF`) or rely on a brittle `.hc-accent-text` `!important` rule (`index.css:51-53`). Measured ratios in `home_hi_hc_xlarge_390` and verified via WCAG luminance math:
  - White (`#FFFFFF`) on `--haq-accent` (`#facc15`) on Cases count badge `"1"` = **`1.53:1`** (FAIL; `>= 4.5:1` required).
  - White (`#FFFFFF`) on `--haq-safe` (`#22c55e`) on `15100`, `1076`, `ChecklistView` `Available`, `DirectoryView` `tel:` = **`2.28:1`** (FAIL).
  - White (`#FFFFFF`) on `--haq-danger` (`#ff4d4d`) on `112`, `181`, `1098`, `1930`, `1090`, `EmergencyBanner`, and wipe confirmations = **`3.27:1`** (FAIL for normal `12px`/`14px` text).
  - `IntakeBar.tsx:200-203` & `GuidanceView.tsx:242-243` apply `.hc-accent-text` (`color: #000000 !important`) even when the button dynamically switches to `--haq-danger` while listening/speaking.
- **Expected Behavior:** Every foreground/background pair satisfies `>= 4.5:1` for normal text and `>= 3.0:1` for large text / UI icons in both default and `.high-contrast` modes without `!important` hacks.
- **Redesign / Fix Strategy:** Replace standalone tokens + `text-white` with paired semantic CSS tokens (`--haq-{role}`, `--haq-{role}-ink`, `--haq-{role}-surface`, `--haq-{role}-surface-ink`, `--haq-{role}-border`) defined in `docs/DESIGN_SYSTEM.md §2` and enforced by `Button`, `StatusBadge`, `AlertBanner`, and `ChecklistRow`.

#### `AUD-SHL-02` (`P0`) — `A / A+ / A++` Text Scaling Fails to Scale `rem`-Sized Typography `[ref: SHL-02, WS-04]`
- **Screen / File:** Global (`frontend/src/App.tsx:230-234`, `frontend/src/index.css:1-69`, plus `text-[10px]`/`text-[11px]` in `CasesView.tsx:421,547`, `ChecklistView.tsx:224`, `DirectoryView.tsx:291,297,317`, `SourcesView.tsx:177`)
- **Reproduction:** Click `A` -> `A+` -> `A++` in `AccessibilityBar` or `SettingsView` and inspect computed `fontSize` across `nav`, badges, cards, and inputs (`home_hi_hc_xlarge_390`).
- **Observed Behavior:** `App.tsx:234` applies `text-base` / `text-lg` / `text-xl` to a wrapper `<div>` rather than `<html>`. Because Tailwind v4 `text-*` utilities compile to `rem` (relative to `<html>` `16px`), all `text-xs`, `text-sm`, `text-lg`, and `text-[10px]`/`text-[11px]` elements remain unscaled (`112` stays `12px`, count badge stays `10px`).
- **Expected Behavior:** Changing text scale updates `<html>` root font size so all `rem`-based typography and layout spacing scale proportionally across every screen with zero horizontal clipping.
- **Redesign / Fix Strategy:** Sync `document.documentElement.dataset.textScale = textScale` in `App.tsx` and define `html[data-text-scale="normal|large|xlarge"]` (`100%` / `112.5%` / `125%`) in `index.css`; eliminate sub-`12px` arbitrary font classes.

#### `AUD-SHL-03` (`P1`) — Static `<html lang="hi">` & Unlocalized Document Title Across EN/HI Toggle `[ref: SHL-04, WS-08]`
- **Screen / File:** Global (`frontend/index.html:2,12`, `frontend/src/App.tsx:74-76,177-183`)
- **Reproduction:** Switch UI language to `English` (`EN`) and inspect `document.documentElement.lang` and `document.title` on any screen.
- **Observed Behavior:** All 34 `*_en_*` live captures in `audit_results.json` reported `htmlLang: "hi"`. Screen readers pronounce English content using Hindi phonetics, and browser `<title>` remains static.
- **Expected Behavior:** `document.documentElement.lang` and `document.title` update immediately whenever `lang` switches between `"hi"` and `"en"`.
- **Redesign / Fix Strategy:** Add a `useEffect` in `App.tsx` synchronizing `document.documentElement.lang = lang` and localized `<title>`.

#### `AUD-SHL-04` (`P1`) — Mobile Header Crowding, Blind Horizontal Nav Overflow (`360px`–`430px`) & `<44px` Shell Targets `[ref: SHL-05, WS-06, WS-07]`
- **Screen / File:** Global Shell (`frontend/src/components/AccessibilityBar.tsx:63-212`)
- **Reproduction:** Open the app at `360x800` or `390x844` in HI or EN.
- **Observed Behavior:**
  - Sticky header (`line 64`) wraps brand + 5 utility buttons across 2 rows, consuming excessive vertical viewport on mobile.
  - `<nav>` (`line 177`) uses `overflow-x-auto` with `scrollW: 625–647px` (EN) and `677–700px` (HI) inside `360–390px` viewports, pushing `Directory`, `Sources`, and `Settings` off-screen with no scroll arrows, fade, wrap, or mobile menu.
  - Measured `< 44px` shell tap targets: Brand button (`173x40px` HI / `189x40px` EN, `line 71`), mobile `"Clear"` icon button (`42x44px`, `line 153-166`), and all 6 nav tabs (`42px` height, `line 187`).
- **Expected Behavior:** Compact mobile header (`112` + quick language/accessibility controls), all 6 destinations directly discoverable at `360px`–`430px` without hidden horizontal overflow, and every interactive target `>= 44x44px`.
- **Redesign / Fix Strategy:** Implement responsive shell navigation using `NavItem` (`min-h-[44px]`): clean horizontal bar on `md+`, and accessible wrapped/drawer or bottom-nav + "More" sheet on `< 768px` with zero horizontal scroll overflow.

#### `AUD-SHL-05` (`P0`) — Incomplete `--haq-*` Tokens, Low-Contrast Default Borders (`1.54:1`) & Unloaded `Noto Sans Devanagari` `[ref: SHL-07, WS-03]`
- **Screen / File:** Global Tokens & Typography (`frontend/src/index.css:3-22,48`, `frontend/index.html:1-18`; border used across all 8 screens)
- **Reproduction:** Compute border contrast (`#d8cfc0` on `#ffffff` and `#faf8f4`) and inspect loaded font faces in `index.html`.
- **Observed Behavior:**
  - `--haq-border` (`#d8cfc0`) on `--haq-surface` (`#ffffff`) = **`1.54:1`** (`1.46:1` on `--haq-bg` `#faf8f4`), failing WCAG 2.2 SC 1.4.11 (`>= 3.0:1`) on every `<input>`, `<select>`, `<textarea>`, and outline button.
  - `index.css:48` declares `"Noto Sans Devanagari"`, but `index.html` neither links Google Fonts nor loads local `.woff2` files, causing silent OS fallback.
  - Only 16 CSS color variables exist; spacing, radius, elevation, focus ring, `--haq-ink-subtle`, `--haq-border-strong`, and paired semantic ink/surface/border tokens are missing.
- **Expected Behavior:** Complete `--haq-*` token set, interactive borders `>= 3.0:1`, and reliable Devanagari + Latin font loading with graceful offline fallback.
- **Redesign / Fix Strategy:** Implement full `--haq-*` tokens (`--haq-border: #8E8475` [`3.68:1`], `--haq-border-strong: #5C5347` [`7.54:1`]) in `index.css` and load `Plus Jakarta Sans` + `Noto Sans Devanagari` in `index.html` / PWA cache.

#### `AUD-SHL-06` (`P1`) — Missing Skip-to-Content Link & Non-Landmark `aria-label` on `<div>` `[ref: SHL-06]`
- **Screen / File:** Global Shell (`frontend/src/App.tsx:233-252`, `frontend/src/components/AccessibilityBar.tsx:94`)
- **Reproduction:** Press `Tab` on initial load; inspect `<div aria-label="Emergency and Accessibility Tools">` in Hindi mode.
- **Observed Behavior:** Keyboard users must tab through 11+ header/nav items before reaching `<main>`. `AccessibilityBar.tsx:94` puts an English-only `aria-label` on a generic `<div>` with no `role`.
- **Expected Behavior:** First `Tab` reveals a Skip-to-Content link targeting `#main-content`; utility toolbar uses `role="group"` with localized EN/HI `aria-label`.
- **Redesign / Fix Strategy:** Add Skip Link at top of `App.tsx`, `id="main-content" tabIndex={-1}` on `<main>`, and localized `role="group"` on utility controls.

#### `AUD-SHL-07` (`P1`) — Incomplete Non-Government-Authority Disclaimer on Home `[ref: SHL-08]`
- **Screen / File:** Home Shell (`frontend/src/App.tsx:277-303`)
- **Reproduction:** Open Home in HI or EN and read the top disclosure box.
- **Observed Behavior:** Banner states `"हक़ वकील नहीं है।"` / `"Haq is not a lawyer."`, omitting explicit notice that Haq is an **independent citizen-assistance platform** and **not a government authority, court, police department, or law firm**.
- **Expected Behavior:** Prominent, calm institutional disclaimer stating independent non-government identity alongside non-legal-advice and stateless (`store: false`) privacy guarantees.
- **Redesign / Fix Strategy:** Render standardized EN/HI disclaimer via `InfoPanel` / `AlertBanner` (`docs/DESIGN_SYSTEM.md §1.3`).

#### `AUD-SHL-08` (`P1`) — UI Preferences Not Persisted Locally (`haq:prefs:v1`) `[ref: SHL-09, WS-17]`
- **Screen / File:** Shell / Storage (`frontend/src/App.tsx:30-35`, `frontend/src/storage/localStore.ts:5-78`)
- **Reproduction:** Change language to EN, enable High Contrast, set `A++`, choose `Central Govt`, and reload the browser.
- **Observed Behavior:** All 5 UI preferences (`lang`, `highContrast`, `textScale`, `locationChoice`, `responseMode`) live only in React state and reset to defaults on refresh.
- **Expected Behavior:** Preferences persist in `localStorage` under `haq:prefs:v1` (with `localStore.ts` in-memory fallback) and are wiped cleanly by `clearAllHaqLocalData()`.
- **Redesign / Fix Strategy:** Add `prefsStore` helpers using `HAQ_STORAGE_PREFIX` (`haq:prefs:v1`) read/written in `App.tsx`.

#### `AUD-SHL-09` (`P2`) — Cross-Tab Settings Sync Gap & Blank `onResumeOnHome` Case State `[ref: SHL-11, SHL-12]`
- **Screen / File:** `frontend/src/App.tsx:180-182,471-478,513`
- **Reproduction:** (a) Generate guidance on Home, open `Settings`, change `responseMode`, return to Home. (b) Click `"View Guidance"` on a case without `guidance_snapshot` if invoked via callback.
- **Observed Behavior:** `SettingsView` receives raw `setResponseMode` instead of `handleChangeResponseMode`, so active guidance on Home does not update. Toggling `lang` in Settings triggers `langMismatchNotice` only when returning to Home. `onResumeOnHome` (`lines 471-478`) clears/leaves stale Home state if `c.guidance_snapshot` is absent.
- **Expected Behavior:** Changing `responseMode` in Settings updates active guidance cleanly; `onResumeOnHome` safely hydrates or explains missing snapshot.
- **Redesign / Fix Strategy:** Pass `handleChangeResponseMode` to `SettingsView` and guard `onResumeOnHome` fallback cleanly.

#### `AUD-SHL-10` (`P2`) — English-Only API Error Strings & Missing Home Error Retry Button `[ref: SHL-12]`
- **Screen / File:** `frontend/src/api/client.ts:51,56,112,137,162,188,210`, `frontend/src/App.tsx:163-169,348-393`
- **Reproduction:** Trigger a network timeout or offline failure on `/api/v1/guide` while UI is in Hindi.
- **Observed Behavior:** `client.ts` throws hardcoded English error strings (`"Request timed out..."`, `"Network error..."`) which render verbatim in Hindi mode; Home error card (`App.tsx:348-393`) shows emergency contacts (`112`, `181`, `1930`, `15100`) but no `"Retry"` button.
- **Expected Behavior:** Localized error messages mapped cleanly in `ErrorState` with a primary `"Retry"` button alongside always-reachable `112`.
- **Redesign / Fix Strategy:** Throw structured/typed error codes or map messages in UI `ErrorState` (`onRetry`) while keeping `112`/helpline fallback.

#### `AUD-SHL-11` (`P2`) — Hardcoded Brand Hex, Masthead `<h1>` Placement & Missing `prefers-reduced-motion` `[ref: SHL-13]`
- **Screen / File:** `frontend/src/components/AccessibilityBar.tsx:79,85`, `frontend/index.html:14`, `frontend/src/index.css:56-69`
- **Reproduction:** Inspect brand tile in `.high-contrast`, inspect heading structure across workspace tabs, and check CSS for `prefers-reduced-motion`.
- **Observed Behavior:** Brand badge hardcodes `#14213D`, `#FAF8F4`, `#F59E0B`; `<body>` in `index.html:14` hardcodes `bg-[#FAF8F4] text-[#14213D]`; `<h1>` lives inside the sticky brand `<button>` (`AccessibilityBar.tsx:85`) rather than each screen's `PageHeader`; `index.css` lacks `@media (prefers-reduced-motion: reduce)`.
- **Expected Behavior:** All colors come from `--haq-*` tokens; masthead uses non-heading wordmark so each screen owns a descriptive `<h1>` (`PageHeader`); reduced-motion media query disables transitions/animations.
- **Redesign / Fix Strategy:** Tokenize brand mark and `<body>`, reserve `<h1>` for `PageHeader`, and add `@media (prefers-reduced-motion: reduce)` in `index.css`.

#### `AUD-SHL-12` (`P2`) — Speech Adapter Hang on Dropped `onend` & Ambiguous `'start_failed'` Error `[ref: SHL-14]`
- **Screen / File:** `frontend/src/speech/adapter.ts:86-90,101-112`, `frontend/src/components/IntakeBar.tsx:131-137`
- **Reproduction:** Start TTS playback (`speak()`) when browser drops `onend`, or fail `recognition.start()` due to browser state.
- **Observed Behavior:** `GuidanceView` stays locked in `speaking = true` if `onend` never fires; `'start_failed'` in `IntakeBar` falls into the generic `"Could not hear clearly"` message rather than indicating microphone initialization failed.
- **Expected Behavior:** Reliable speech state recovery and distinct, helpful microphone error copy.
- **Redesign / Fix Strategy:** Map `'start_failed'` explicitly in `IntakeBar` and add defensive speech synthesis state guard/polling cleanup in `adapter.ts`/`GuidanceView`.

---

### 3.2 Home / Citizen Assistance (`IntakeBar.tsx`, `App.tsx`)

#### `AUD-HOM-01` (`P1`) — Missing Loading Skeleton & `aria-live` Status During Guidance Submission `[ref: HOM-01]`
- **Screen / File:** Home (`frontend/src/App.tsx:305-457`, `frontend/src/components/IntakeBar.tsx:400-416`)
- **Reproduction:** Submit a problem on Home (`POST /api/v1/guide`).
- **Observed Behavior:** Only the submit button label changes to `"Understanding your problem..."`; no `LoadingSkeleton` or polite status region appears below the form to communicate active retrieval/analysis.
- **Expected Behavior:** Structured `LoadingSkeleton` card with `role="status"` and `aria-live="polite"` (no fake `%` progress bar).
- **Redesign / Fix Strategy:** Render `LoadingSkeleton` (`variant="guidance"`) in `App.tsx` while `loading === true`.

#### `AUD-HOM-02` (`P1`) — Missing `maxLength=3000`, Character Counter & Short-Input Validation Message `[ref: HOM-02]`
- **Screen / File:** Home (`frontend/src/components/IntakeBar.tsx:289-305,402`, `backend/src/routes/api.js:19`)
- **Reproduction:** Type 1 character (`"a"`) or paste `> 3000` characters into `#haq-problem-input`.
- **Observed Behavior:** Submit button stays silently disabled for `< 2` characters without explaining why; pasting `> 3000` characters triggers a backend `GuideRequestSchema` validation error instead of client-side prevention.
- **Expected Behavior:** Enforce `maxLength={3000}`, show character count near limit, and display clear inline validation message via `FormField` if submitted with `< 2` characters.
- **Redesign / Fix Strategy:** Upgrade `#haq-problem-input` to design-system `Textarea` + `FormField` with `maxLength={3000}` and explicit validation feedback.

#### `AUD-HOM-03` (`P1`) — Focus Indicator Suppressed on Location `<select>` & `21px` Inner Hit Height `[ref: HOM-03]`
- **Screen / File:** Home (`frontend/src/components/IntakeBar.tsx:218-234`)
- **Reproduction:** Press `Tab` onto the state/location `<select>` on Home (`home_hi_360` / `home_en_390`).
- **Observed Behavior:** `focus:outline-none` (`line 227`) suppresses the browser/global `:focus-visible` outline, and the inner `<select>` measured **`21px` height** in `audit_results.json`.
- **Expected Behavior:** Full `min-h-[44px]` hit target with crisp `3px` `--haq-focus-ring` visible on keyboard focus.
- **Redesign / Fix Strategy:** Replace with design-system `Select` + `FormField` (`min-h-[44px]`).

#### `AUD-HOM-04` (`P1`) — Guided Helper Sub-44px Controls & Hidden Active Details Count `[ref: HOM-04]`
- **Screen / File:** Home (`frontend/src/components/IntakeBar.tsx:310-398`)
- **Reproduction:** Measure Guided Helper toggle (`line 326`) and 4 optional helper fields (`lines 339, 353, 365, 382`) in `guided_helper_en_390`.
- **Observed Behavior:** Toggle button measured **`40px`** height; all 4 inputs/selects measured **`42px`** height; collapsing the panel after filling fields shows zero visual badge of active details.
- **Expected Behavior:** All 5 controls `>= 44px` tall (`FormField` + `Input`/`Select`), and collapsed toggle shows active field count (e.g., `2 details added`).
- **Redesign / Fix Strategy:** Use `Button`, `FormField`, `Input`, `Select` (`min-h-[44px]`) and render active count badge on toggle.

#### `AUD-HOM-05` (`P2`) — Starter Examples Auto-Submit Immediately & Home Lacks Scope/Process Framing `[ref: HOM-05]`
- **Screen / File:** Home (`frontend/src/components/IntakeBar.tsx:177-192,427-445`)
- **Reproduction:** Click any starter example card on Home.
- **Observed Behavior:** Immediately calls `onSubmitProblem(item.prompt)` without letting users review or edit the prompt or state selection; Home lacks a concise scannable summary of supported issues and what happens when a query is submitted.
- **Expected Behavior:** Clear Home overview (supported issue domains, 3-step "What happens on submit" flow, privacy expectations) and starter examples that clearly populate/allow quick edit or clarify immediate submission.
- **Redesign / Fix Strategy:** Add structured Home framing (`InfoPanel` + domain chips) and clarify/populate starter interaction.

---

### 3.3 Safety Routing (`EmergencyBanner.tsx`) — Statically Verified

#### `AUD-EMG-01` (`P0`) — `.high-contrast` `text-white` Failures (`3.27:1`) & `1.54:1` Secondary Button Border `[ref: SHL-01, SHL-07, Static Audit]`
- **Screen / File:** Emergency Banner (`frontend/src/components/EmergencyBanner.tsx:25,32,49,88`)
- **Reproduction:** Trigger an immediate-danger query (`"मेरा पति मार रहा है"`) in `.high-contrast` mode (or inspect `"I am safe right now"` button border in default mode).
- **Observed Behavior:**
  - `lines 25, 32, 49` render `text-white` (`#FFFFFF`) on `var(--haq-danger)` (`#ff4d4d` in `.high-contrast`) = **`3.27:1`** (fails `4.5:1` for `text-xs` badge at `line 32` and `text-sm` helpline label at `line 56`).
  - `line 88` uses `borderColor: 'var(--haq-border)'` (`#d8cfc0` on `#f2ede4` = `1.32:1`) on the `"I am safe right now — view legal options"` button.
- **Expected Behavior:** Compliant `--haq-danger-ink` (`>= 4.5:1`) on all danger badges/cards and `--haq-border-strong` (`>= 3.0:1`) on the bypass button.
- **Redesign / Fix Strategy:** Rebuild with `Card` (`tone="danger"`), `AlertBanner`, `StatusBadge`, and `Button` (`variant="secondary"`).

---

### 3.4 Guidance Screen (`GuidanceView.tsx`)

#### `AUD-GUD-01` (`P0`) — Unbreakable `official_url` Widens `360px` Mobile Viewport to `376px` `[ref: GUD-01, WS-26]`
- **Screen / File:** Guidance View (`frontend/src/components/GuidanceView.tsx:721-730`)
- **Reproduction:** Render guidance containing a long official URL at `360x800` (`guidance_en_360`, `draft_modal_en_360`).
- **Observed Behavior:** `<a className="mt-1 inline-flex items-center gap-1 text-xs font-bold underline"><span>{src.official_url}</span>` lacks `break-all` and `min-w-0`, expanding `docScrollW` from `360` to **`376` (`+16px`)**; link height measured **`16px`**.
- **Expected Behavior:** `docScrollW <= 360` at `360px` viewport; URLs wrap cleanly via `break-all` and offer `>= 44px` comfortable tap area.
- **Redesign / Fix Strategy:** Render source links via `SourceRefTag` with `break-all min-w-0 min-h-[44px]`.

#### `AUD-GUD-02` (`P0`) — `distinction_note` Contrast Ratio `4.44:1` Fails WCAG AA (`4.5:1`) `[ref: GUD-02]`
- **Screen / File:** Guidance View (`frontend/src/components/GuidanceView.tsx:415-419`)
- **Reproduction:** View `"What This May Mean"` card with `distinction_note` in default theme (`guidance_en_390`).
- **Observed Behavior:** Live audit measured `--haq-accent` (`rgb(194, 65, 12)` / `#c2410c`) `14px` semibold text on `--haq-surface-muted` (`rgb(242, 237, 228)` / `#f2ede4`) at **`4.44:1`** (`< 4.5:1`).
- **Expected Behavior:** Contrast ratio `>= 4.5:1` across all surfaces (`--haq-surface`, `--haq-bg`, `--haq-surface-muted`).
- **Redesign / Fix Strategy:** Darken default `--haq-accent` to `#9A3412` (`6.27:1` on `#F2EDE4`) and use `--haq-accent-surface-ink` (`#7C2D12`).

#### `AUD-GUD-03` (`P1`) — Unlabeled Follow-Up Input (`orphanedInputs`) & Single-Intent Contextless Submit `[ref: GUD-03]`
- **Screen / File:** Guidance View (`frontend/src/components/GuidanceView.tsx:582-604`)
- **Reproduction:** Inspect follow-up `<input type="text">` in `guidance_en_390`.
- **Observed Behavior:** Relying solely on `placeholder`, it was flagged as an orphaned input (`orphanedInputs: 1` in all `guidance_en_*` states). Submitting always passes `actionIntent: 'explain_step'` with no visible loading state, error recovery, or previous follow-up context indicator.
- **Expected Behavior:** Accessible `<label htmlFor>` via `FormField`, clear follow-up prompt guidance, and inline loading/error feedback.
- **Redesign / Fix Strategy:** Wrap in `FormField` + `Input` (`min-h-[44px]`) and show inline follow-up loading/error feedback.

#### `AUD-GUD-04` (`P1`) — Missing `aria-pressed` / `aria-expanded` & 40+ Sub-44px Targets in GuidanceView `[ref: GUD-04]`
- **Screen / File:** Guidance View (`frontend/src/components/GuidanceView.tsx:266-319,351-360,671,682`)
- **Reproduction:** Measure interactive controls on Guidance at `360px`/`390px` (`guidance_en_390`: `47` small tap targets).
- **Observed Behavior:** Mode toggle buttons (`38px` h, missing `aria-pressed`), `"Save to My Cases"` (`38px` h), `"Checklist"` (`38px` h), `"What is verified vs. check locally"` toggle (`182x16px` EN / `127x16px` HI, missing `aria-expanded`), and contact `tel:` / `"Official Site"` links (`42px` h).
- **Expected Behavior:** All controls `>= 44px` height with explicit `aria-pressed` / `aria-expanded` attributes.
- **Redesign / Fix Strategy:** Use `Tabs`/`Button` (`min-h-[44px]`) and `InfoPanel` (`collapsible` with `aria-expanded`).

#### `AUD-GUD-05` (`P1`) — `source_ids` Omitted on `rights_and_options` & `workflow_steps` `[ref: GUD-05]`
- **Screen / File:** Guidance View (`frontend/src/components/GuidanceView.tsx:458-469,480-547`)
- **Reproduction:** Inspect rendered rights and action steps for any guidance response containing `source_ids`.
- **Observed Behavior:** `rights_and_options[i].source_ids` and `workflow_steps[i].source_ids` are never displayed, blurring which statements come from verified official sources vs. general practical guidance.
- **Expected Behavior:** Each right and workflow step displays `SourceRefTag` citations (or a clear `"Practical guidance"` tag when `source_ids` is empty) plus clear epistemic separation (`Verified`, `Conditional`, `Needs verification`, `Practical recommendation`).
- **Redesign / Fix Strategy:** Render `SourceRefTag` badges per item and group epistemic callouts via `InfoPanel` / `StatusBadge`.

#### `AUD-GUD-06` (`P2`) — Heading Scale Inversion on `"Understanding Your Problem"` `[ref: GUD-06]`
- **Screen / File:** Guidance View (`frontend/src/components/GuidanceView.tsx:383-386`)
- **Reproduction:** Inspect `<h2>` (`text-xs uppercase`) followed by `<p>` (`text-lg font-extrabold`).
- **Observed Behavior:** Section heading `<h2>` is styled smaller than the paragraph immediately beneath it, inverting visual hierarchy.
- **Expected Behavior:** Section headings visually outweigh body text in a clean `h1 -> h2 -> h3` hierarchy.
- **Redesign / Fix Strategy:** Render problem summary inside `PageHeader` (`<h1>`) and promote section `<h2>` headings (`1.25rem` bold).

#### `AUD-GUD-07` (`P2`) — Missing One-Tap Copy Button on `"What to say"` Citizen Script `[ref: GUD-07]`
- **Screen / File:** Guidance View (`frontend/src/components/GuidanceView.tsx:512-521`)
- **Reproduction:** Open any workflow step with `what_to_say`.
- **Observed Behavior:** Citizens must manually select text to copy the suggested officer/portal script.
- **Expected Behavior:** `>= 44px` Copy button with `"Copied"` confirmation (`role="status"`).
- **Redesign / Fix Strategy:** Add `Button` (`variant="secondary"`, `size="sm"`, `min-h-[44px]`) with copy status feedback.

---

### 3.5 Draft Application Modal (`DraftModal.tsx`)

#### `AUD-DRF-01` (`P0`) — Broken Modal Focus Management, Focus Trap, Return Focus & Scroll Lock `[ref: DRF-01]`
- **Screen / File:** Draft Modal (`frontend/src/components/DraftModal.tsx:62-71,130-164`)
- **Reproduction:** Click `"Draft Police Report"` in `GuidanceView`, then press `Tab` and `Escape` (`modalCheck` in `audit_results.json`).
- **Observed Behavior:**
  - On open: `activeInsideModalOnOpen` is `{ activeTag: "BODY", insideDialog: false }`.
  - Pressing `Tab` cycles behind the backdrop into background elements (no focus trap).
  - Pressing `Escape` closes the modal without returning focus to the opener (`afterEscFocus: "BODY:"`).
  - Background `<body>` remains scrollable; dialog uses `aria-label` instead of `aria-labelledby` pointing to `<h2 id="...">`.
- **Expected Behavior:** Full WCAG 2.2 Dialog pattern: initial focus inside modal, `Tab`/`Shift+Tab` trap, `Escape`/Close restores focus to trigger button, body scroll locked, `aria-labelledby` bound to heading.
- **Redesign / Fix Strategy:** Replace custom overlay with reusable `Modal` primitive (`docs/DESIGN_SYSTEM.md §5.7`).

#### `AUD-DRF-02` (`P1`) — All 6 Modal Inputs Lack `<label>` / `aria-label` & Required/Optional Markers `[ref: DRF-02]`
- **Screen / File:** Draft Modal (`frontend/src/components/DraftModal.tsx:198-246`)
- **Reproduction:** Open `DraftModal` (`draft_modal_en_390`: `7` orphaned inputs — 6 modal + 1 background `followUpText`).
- **Observed Behavior:** `applicantName`, `address`, `departmentOrSeller`, `referenceNumber`, `durationOrDate`, and `amount` rely solely on `placeholder` text and lack clear optional vs. required-to-verify hints.
- **Expected Behavior:** Every input wrapped in `FormField` with visible `<label htmlFor>`, `(Optional)` badge, and helpful format guidance.
- **Redesign / Fix Strategy:** Wrap all 6 inputs (and draft `<Textarea>`) in `FormField`.

#### `AUD-DRF-03` (`P1`) — Print Clips Scrollable `<textarea>`, Missing Download `.txt` & Missing `[PLACEHOLDER]` Check `[ref: DRF-03]`
- **Screen / File:** Draft Modal & Print CSS (`frontend/src/components/DraftModal.tsx:140,166,313-327,350-371`; `frontend/src/index.css:65-69`)
- **Reproduction:** Click `"Print / Save PDF"`, or click `"Copy Text"` while `[PLACEHOLDER]` tokens remain unedited.
- **Observed Behavior:** `<textarea rows={12}>` sits inside `max-h-[92vh] overflow-hidden` (`line 140`) with no `@media print` unclipping or expanded print block, truncating multi-page drafts on print/PDF. No `"Download .txt"` button exists. No pre-copy/print warning flags remaining `[PLACEHOLDER]` markers in `editedText`.
- **Expected Behavior:** Full unclipped print output, UTF-8 `.txt` download action, live warning listing unreplaced `[PLACEHOLDER]` markers, and prominent draft-only review warning.
- **Redesign / Fix Strategy:** Add print-only expanded view + `@media print` modal reset, `.txt` download button, and placeholder regex detector.

#### `AUD-DRF-04` (`P2`) — `"Fill"` Missing `disabled={loading}`, Sub-44px Confirm/Retry Buttons & Timer Leak `[ref: DRF-04]`
- **Screen / File:** Draft Modal (`frontend/src/components/DraftModal.tsx:105,119,247-253,272,280,301`)
- **Reproduction:** Click `"Fill"` during initial load, or measure overwrite confirm (`py-1.5` ~`30px`) and Retry (`min-h-[40px]`) buttons.
- **Observed Behavior:** `"Fill"` omits `disabled={loading}`; confirm/Retry buttons are `< 44px`; `setTimeout` (`lines 105, 119`) is not cleared on unmount.
- **Expected Behavior:** All buttons `>= 44px`, `"Fill"` disabled during `loading`, and copy timer cleaned up on unmount.
- **Redesign / Fix Strategy:** Use `Button` (`min-h-[44px]`), `ConfirmDialog`, and cleanup ref in `useEffect`.

#### `AUD-DRF-05` (`P2`) — Close `<X />` Icon Missing `aria-hidden="true"` `[ref: DRF-05]`
- **Screen / File:** Draft Modal (`frontend/src/components/DraftModal.tsx:162`)
- **Reproduction:** Inspect `<X className="h-5 w-5" />` inside Close button.
- **Observed Behavior:** Decorative icon lacks `aria-hidden="true"`.
- **Expected Behavior:** Decorative SVG hidden from accessibility tree via `IconButton`.
- **Redesign / Fix Strategy:** Replace with `IconButton`.

---

### 3.6 My Cases & Action Tracker (`CasesView.tsx`, `casesStore.ts`)

#### `AUD-CAS-01` (`P1`) — Immediate Destructive Case, Timeline Step & Reminder Deletion Without Confirmation `[ref: WS-09]`
- **Screen / File:** My Cases (`frontend/src/components/CasesView.tsx:502-514,581-590,736-743`)
- **Reproduction:** Click `Delete` (`हटाएं`) on any saved case, timeline step, or reminder in `CasesView`.
- **Observed Behavior:** Immediately erases the case (including saved guidance snapshot, timeline entries, checklist, and reminders) from `localStorage` with zero confirmation or undo.
- **Expected Behavior:** Destructive deletions require confirmation via `ConfirmDialog` explaining what will be lost.
- **Redesign / Fix Strategy:** Gate `deleteCase`, `deleteTimelineStep`, and `deleteReminder` behind `ConfirmDialog`.

#### `AUD-CAS-02` (`P1`) — All 7 Case Status Badges Share Identical Blue Styling & Lack Status Icons `[ref: WS-11]`
- **Screen / File:** My Cases (`frontend/src/components/CasesView.tsx:47-55,422-424`)
- **Reproduction:** Switch cases across `New`, `Understanding`, `Action Required`, `Waiting for Response`, `Follow-Up Required`, `Resolved`, and `Archived`.
- **Observed Behavior:** All 7 `CaseStatus` values render the exact same `var(--haq-badge-info-bg)` blue pill with no icon, making urgent `"Action Required"` / `"Follow-Up Required"` indistinguishable at a glance from `"Resolved"` or `"Archived"`.
- **Expected Behavior:** Distinct semantic tone + `lucide-react` icon + clear EN/HI label for each of the 7 statuses (`StatusBadge`).
- **Redesign / Fix Strategy:** Replace inline pill with `StatusBadge` (`docs/DESIGN_SYSTEM.md §5.5`).

#### `AUD-CAS-03` (`P1`) — Missing Case Search, Status Filter & Unwired `updateCaseDetails` Edit UI `[ref: WS-12]`
- **Screen / File:** My Cases (`frontend/src/components/CasesView.tsx:375-391,443-449`, `frontend/src/storage/casesStore.ts:147-152`)
- **Reproduction:** Attempt to search cases by keyword, filter by `"Action Required"` / `"Resolved"`, or edit an existing case's title/summary.
- **Observed Behavior:** Only 3 tabs (`Active`, `Archived`, `All`) exist; `updateCaseDetails` in `casesStore.ts:147-152` is never wired in the UI.
- **Expected Behavior:** Search input, status filter, and Edit Case Details form (`Save` / `Cancel`) for title and summary.
- **Redesign / Fix Strategy:** Add search + status filter (`Tabs` / `Select`) and Edit Case form calling `updateCaseDetails`.

#### `AUD-CAS-04` (`P1`) — 11 Orphaned Form Inputs in `CasesView` (`New Case`, Timeline, Reminders) `[ref: WS-05]`
- **Screen / File:** My Cases (`frontend/src/components/CasesView.tsx:336-353,597-653,750-774`)
- **Reproduction:** Open New Case, Timeline entry, and Reminder forms in `CasesView` (`cases_en_*`: `11` orphaned inputs; `cases_hi_*`: `9` when New Case form closed).
- **Observed Behavior:** `newTitle`, `newSummary`, 6 timeline fields (`stepNextDate` uses `title` only), and 3 reminder fields (`remDate` has neither placeholder nor `aria-label`) lack `<label htmlFor>` or `aria-label`.
- **Expected Behavior:** Every input uses `FormField` with visible `<label htmlFor>`, required/optional markers, and validation feedback.
- **Redesign / Fix Strategy:** Wrap all 11 fields in `FormField` + `Input` / `Textarea`.

#### `AUD-CAS-05` (`P1`) — Severe Sub-44px Tap Targets (`16px`–`42px`) in `CasesView` `[ref: WS-06]`
- **Screen / File:** My Cases (`frontend/src/components/CasesView.tsx:248,258,287,295,357,365,381,454-509,532,573,581,736,756-777`)
- **Reproduction:** Measure interactive elements in `cases_en_390` (`41` targets `<44px`).
- **Observed Behavior:** Timeline complete toggle (**`20x20px`**), edit/delete step icons (**`28x28px`**), reminder delete (**`16x16px`**), wipe confirm buttons (`~30px`), Save/Cancel (`87x34px` / `71x34px`), filter pills & card action buttons (`38px`), reminder inputs/button (`40px`), `"New Case"`/`"Delete All"` (`42px`).
- **Expected Behavior:** `>= 44x44px` hit areas on all icon buttons, toggles, pills, inputs, and CTAs.
- **Redesign / Fix Strategy:** Use `IconButton` (`min-h-[44px] min-w-[44px]`), `Button`, `TimelineItem`, and `Input`.

#### `AUD-CAS-06` (`P1`) — Case Selection Desyncs From Filter & Timeline Edit Cancel Leaks Dirty Fields `[ref: WS-18]`
- **Screen / File:** My Cases (`frontend/src/components/CasesView.tsx:104,665-668`)
- **Reproduction:** (a) Select an active case, switch filter to `Archived`; (b) Edit a timeline entry with dept/ref/notes, then click `Cancel`.
- **Observed Behavior:** (a) Right detail pane continues showing the active case while left list shows `Archived` (or empty), because `cases.find(...)` runs before `filteredCases[0]`. (b) `Cancel` clears only `editingEntryId` and `stepTitle`, leaving `stepRef`, `stepDept`, `stepResponse`, `stepNextDate`, and `stepNotes` populated.
- **Expected Behavior:** `activeCase` resolves strictly from `filteredCases`; `Cancel` resets all 7 timeline form fields.
- **Redesign / Fix Strategy:** Resolve `activeCase` from `filteredCases` and extract `resetTimelineForm()`.

#### `AUD-CAS-07` (`P2`) — English `aria-label` in Hindi Mode, Missing `aria-pressed` & Unlocalized Fallback Case Title `[ref: SHL-14, WS-19, WS-20, WS-21, WS-22]`
- **Screen / File:** My Cases (`frontend/src/components/CasesView.tsx:377-389,410-431,421,537,541,547,579,588,721-725,742`; `frontend/src/storage/casesStore.ts:75`)
- **Reproduction:** Inspect `CasesView` in Hindi mode (`cases_hi_390`) and inspect `createCaseFromGuidance` fallback title.
- **Observed Behavior:** `line 537` hardcodes English `aria-label="Mark step complete"`; filter pills and case selector cards omit `aria-pressed`/`aria-current`; decorative icons omit `aria-hidden="true"`; badges use `10px`/`11px` fonts; `casesStore.ts:75` defaults fallback title to English `'Citizen Guidance Case'`.
- **Expected Behavior:** Bilingual `aria-label`, `aria-current`/`aria-pressed`, `aria-hidden="true"` on decorative icons, `>= 12px` badge text, and Hindi fallback title `'नागरिक मार्गदर्शन मामला'`.
- **Redesign / Fix Strategy:** Encapsulate in `Tabs`, `Card`, `StatusBadge`, `TimelineItem`, and localize `casesStore.ts:75`.

---

### 3.7 Documents & Checklists (`ChecklistView.tsx`, `casesStore.ts`)

#### `AUD-CHK-01` (`P1`) — Topic Load Overwrites Saved Statuses/Notes & Drops Custom Items `[ref: SHL-10, WS-13]`
- **Screen / File:** Documents & Checklists (`frontend/src/components/ChecklistView.tsx:73-82`, `frontend/src/storage/casesStore.ts:184-192`)
- **Reproduction:** Mark checklist items `Available`, add `obtained_from` notes and a custom document, then load or switch a topic from `"Load Checklist by Topic"`.
- **Observed Behavior:** Standalone mode (`lines 79-82`) replaces the entire array (`setStandaloneItems(mapped)`), wiping all custom items and saved statuses/notes. Case-linked mode (`lines 73-78` via `casesStore.ts:184-192` `upsertChecklistItem`) overwrites matching IDs back to `'unavailable'` and `''`.
- **Expected Behavior:** Loading/merging a topic preserves existing `status`, `obtained_from`, and `custom` items (with `ConfirmDialog` only if user explicitly requests replacing).
- **Redesign / Fix Strategy:** Merge by `id` preserving `status`/`obtained_from` and retaining `requirement_level === 'custom'` rows.

#### `AUD-CHK-02` (`P1`) — Missing Progress Summary, Empty State for Blank Cases & Zero-Upload Framing `[ref: WS-14]`
- **Screen / File:** Documents & Checklists (`frontend/src/components/ChecklistView.tsx:212-319`)
- **Reproduction:** Create a blank case in `CasesView` and click `Docs (0)`.
- **Observed Behavior:** Renders blank space above `"Add Custom Document"` with zero guidance or quick topic-load CTA; no completion progress bar (`ready / total`) exists anywhere, and `"Source Specified"` vs `"Commonly Useful"` distinction can be clearer alongside explicit no-upload privacy framing.
- **Expected Behavior:** `EmptyState` with quick topic CTA when empty, clear readiness progress bar (`X of Y ready`), and prominent no-upload explanation (`InfoPanel`).
- **Redesign / Fix Strategy:** Add `EmptyState`, progress indicator, and `InfoPanel` / `ChecklistRow`.

#### `AUD-CHK-03` (`P1`) — 8 Orphaned Form Inputs (`obtained_from` + Custom Document Inputs) `[ref: WS-05]`
- **Screen / File:** Documents & Checklists (`frontend/src/components/ChecklistView.tsx:307-314,329-345`)
- **Reproduction:** Open `Documents` (`documents_en_*` / `documents_hi_*`: `8` orphaned inputs).
- **Observed Behavior:** Per-row `"Note: obtained from / location"` inputs (6 default rows) and both `"Add Custom Document"` inputs rely solely on placeholders.
- **Expected Behavior:** Visible `<label htmlFor>` on custom form (`FormField`) and explicit item-scoped `<label>`/`aria-label` on `obtained_from` inside `ChecklistRow`.
- **Redesign / Fix Strategy:** Implement inside `FormField` + `ChecklistRow`.

#### `AUD-CHK-04` (`P1`) — Sub-44px Checklist Toggles, Note Inputs & `16x16px` Remove Button `[ref: WS-06]`
- **Screen / File:** Documents & Checklists (`frontend/src/components/ChecklistView.tsx:170,189,264,290,312,335,343,349`)
- **Reproduction:** Inspect tap targets in `documents_en_390` (`36` targets `<44px`).
- **Observed Behavior:** `Available`/`Unavailable`/`N/A` toggles (`36px` h), `obtained_from` input (`36px` h), custom remove button (**`16x16px`**), selects & custom inputs (`42px` h).
- **Expected Behavior:** All toggles, inputs, selects, and remove `IconButton`s `>= 44px`.
- **Redesign / Fix Strategy:** Enforce `min-h-[44px]` in `ChecklistRow`, `IconButton`, `Select`, and `Input`.

#### `AUD-CHK-05` (`P2`) — Missing `aria-pressed`, Sub-12px Badges, Plain Loading Text & EN/HI Label Desync `[ref: WS-20, WS-21, WS-22, WS-23]`
- **Screen / File:** Documents & Checklists (`frontend/src/components/ChecklistView.tsx:42-59,210,224,270,286-303`)
- **Reproduction:** Toggle UI language after loading a standalone checklist, or inspect loading/toggle semantics.
- **Observed Behavior:** Checklist 3-state toggles lack `aria-pressed`; badge uses `10px` font (`line 224`); trash icon lacks `aria-hidden="true"` (`line 270`); loading renders plain `<p>` text (`line 210`); switching EN/HI leaves existing non-custom item labels in the prior language.
- **Expected Behavior:** `aria-pressed`, `>= 12px` badges, `LoadingSkeleton`, and automatic localized label refresh while preserving user status/notes.
- **Redesign / Fix Strategy:** Re-sync non-custom topic labels on `lang` change and use `ChecklistRow` + `LoadingSkeleton`.

---

### 3.8 Service Directory (`DirectoryView.tsx`, `api/client.ts`, `types.ts`)

#### `AUD-DIR-01` (`P0`) — Domain Filter Dropdown Broken + React `key` Console Error `[ref: SHL-03, WS-01]`
- **Screen / File:** Service Directory & Official Sources (`legal-knowledge/registry/domains.json:4-82`, `backend/src/routes/api.js:98-103`, `frontend/src/types.ts:231-235`, `frontend/src/api/client.ts:75-84`, `frontend/src/components/DirectoryView.tsx:222-226`, `frontend/src/components/SourcesView.tsx:135-139`)
- **Reproduction:** Open `Directory` or `Sources` and inspect the Domain `<select>` and browser console.
- **Observed Behavior:** `/api/v1/domains` returns `{ code, name_en, name_hi }` from `domains.json`, while `types.ts` and the UI read `{ id, label_en, label_hi }` and `client.ts:80` returns `json.domains || []` verbatim. Console logs React warning `"Each child in a list should have a unique \"key\" prop... DirectoryView"`, and all 10 domain `<option>` elements render empty with `value={undefined}`.
- **Expected Behavior:** Domain `<select>` renders all 10 bilingual domain labels (`id`/`code` normalized) with zero console errors.
- **Redesign / Fix Strategy:** Normalize `DomainInfo` inside `fetchDomainsRegistry()` in `api/client.ts` (`id: d.id ?? d.code`, `code: d.code ?? d.id`, `label_en: d.label_en ?? d.name_en`, `label_hi: d.label_hi ?? d.name_hi`, preserving `name_en`/`name_hi`) and update `types.ts`.

#### `AUD-DIR-02` (`P1`) — Redundant Refetch & 11 `net::ERR_ABORTED` Failures on Language/Tab Switches `[ref: WS-10]`
- **Screen / File:** Service Directory & Official Sources (`frontend/src/components/DirectoryView.tsx:98`, `frontend/src/components/SourcesView.tsx:64`)
- **Reproduction:** Switch `EN` <-> `HI` or switch tabs while browsing `Directory` or `Sources`.
- **Observed Behavior:** `useEffect` includes `isHi` even though `/api/v1/directory` and `/api/v1/sources` return bilingual data regardless of UI language, triggering duplicate fetches and `11x net::ERR_ABORTED` (`audit_results.json`).
- **Expected Behavior:** Language switching updates labels locally without re-fetching API endpoints.
- **Redesign / Fix Strategy:** Remove `isHi` from `useEffect` dependency arrays and format fallback errors at render time.

#### `AUD-DIR-03` (`P1`) — Hardcoded `state: 'uttar_pradesh'`, Unfiltered Recent Chips & Raw Level Badges `[ref: WS-16]`
- **Screen / File:** Service Directory (`frontend/src/components/DirectoryView.tsx:55,79,153-162,272-275,300`)
- **Reproduction:** Set location to `Central Govt / All India`, open `Directory`; click a `"Recently Viewed"` chip while another filter is active; search `"xyznonexistent"`; view in Hindi.
- **Observed Behavior:** Ignores user `locationChoice` (`line 79`); recent chip (`line 157`) only sets `query` without clearing conflicting category/level/domain filters; empty state (`lines 272-275`) lacks a `"Reset filters"` button; card level badge (`line 300`) prints raw English `'national'`/`'state'`/`'district'` in Hindi.
- **Expected Behavior:** Honors `locationChoice` (with clear UP/Central toggle), resets conflicting filters on recent-chip select, renders `EmptyState` with Reset CTA, and localizes level badges.
- **Redesign / Fix Strategy:** Sync initial level/state scope with `locationChoice`, reset filters cleanly, and localize level labels in `StatusBadge`.

#### `AUD-DIR-04` (`P1`) — Orphaned Search Input & 67–72 Sub-44px Tap Targets `[ref: WS-05, WS-06]`
- **Screen / File:** Service Directory (`frontend/src/components/DirectoryView.tsx:128,158,187-198,205,218,236,263,328,340`)
- **Reproduction:** Measure interactive elements in `directory_en_*` / `directory_hi_*` (`67–72` targets `<44px`; `1` orphaned input).
- **Observed Behavior:** Search input lacks `<label>` / `aria-label`; `"All"` chip is **`41x36px`**; all 15 category pills are **`36px` h**; recent chips are `~26px` h; card `tel:` / `"Official Portal"` / `"Retry"` buttons are `40px` h; emergency strip `tel:` links and selects are `42px` h.
- **Expected Behavior:** Labeled search input (`FormField`) and `>= 44x44px` chips, pills, links, and selects.
- **Redesign / Fix Strategy:** Use `FormField`, `Input`, `Select`, `Tabs`/chips (`min-h-[44px]`), and `Button`.

#### `AUD-DIR-05` (`P2`) — Missing `aria-pressed`, Sub-12px Badges & Plain Loading Text `[ref: WS-20, WS-22]`
- **Screen / File:** Service Directory (`frontend/src/components/DirectoryView.tsx:232-244,271,291,297,317`)
- **Reproduction:** Inspect category chip ARIA attributes, badge font sizes, and loading state.
- **Observed Behavior:** Category pills lack `aria-pressed`; metadata badges use `10px`/`11px`; loading shows plain `<p>Loading...</p>`.
- **Expected Behavior:** `aria-pressed={active}`, `>= 12px` typography, and `LoadingSkeleton`.
- **Redesign / Fix Strategy:** Upgrade to design-system chips, `StatusBadge`, and `LoadingSkeleton`.

---

### 3.9 Official Sources & Verification (`SourcesView.tsx`, `api/client.ts`, `types.ts`)

*(Note: `AUD-DIR-01` Domain filter bug and `AUD-DIR-02` `isHi` abort/refetch bug also apply directly to `SourcesView.tsx:64,135-139`.)*

#### `AUD-SRC-01` (`P1`) — Missing Empty State, Unexplained `verification_warning` & Raw English Enums `[ref: WS-15]`
- **Screen / File:** Official Sources (`frontend/src/components/SourcesView.tsx:145,160-220`)
- **Reproduction:** Search `"xyznonexistent"` in `Sources`, inspect flagged sources (`verification_warning`), or view in Hindi (`sources_hi_*`).
- **Observed Behavior:** Zero results renders blank space below `"0 curated source(s)"` with no `EmptyState` reset button; `verification_warning` renders an amber icon alongside `"Verified: <date>"` without explaining why review is flagged (`>180 days` / `amended`); `source_category` and `amendment_status` render raw English enum strings in Hindi mode; error banner (`line 145`) lacks `role="alert"`.
- **Expected Behavior:** Clear separation of official metadata vs. Haq plain-language summary, `EmptyState` with Reset CTA, explicit bilingual explanation of `verification_warning`, localized category/amendment enums, and `ErrorState` (`role="alert"`).
- **Redesign / Fix Strategy:** Render sources with `Card`, `SourceRefTag`, `StatusBadge`, `InfoPanel`/`Tooltip`, `EmptyState`, and `ErrorState`.

#### `AUD-SRC-02` (`P1`) — Orphaned Search Input & 51 Sub-44px Tap Targets (`16px` Official Links) `[ref: WS-05, WS-06]`
- **Screen / File:** Official Sources (`frontend/src/components/SourcesView.tsx:86-97,105,119,131,150,211`)
- **Reproduction:** Measure interactive elements in `sources_en_*` / `sources_hi_*` (`51` targets `<44px`; `1` orphaned input).
- **Observed Behavior:** Search input lacks `<label>` / `aria-label`; `"Open Official Link"` / `"आधिकारिक पृष्ठ खोलें"` links measure **`119x16px` / `126x16px`** across every source card; 3 filter `<select>`s are `42px` h; `"Retry"` is `40px` h.
- **Expected Behavior:** Labeled search (`FormField`) and `>= 44px` interactive links, selects, and buttons.
- **Redesign / Fix Strategy:** Use `FormField`, `Select`, and `Button` / padded `SourceRefTag` link (`min-h-[44px]`).

#### `AUD-SRC-03` (`P2`) — `11px` Badge Text, Missing `aria-hidden` & Plain Loading Text `[ref: WS-21, WS-22]`
- **Screen / File:** Official Sources (`frontend/src/components/SourcesView.tsx:158,177,185`)
- **Reproduction:** Inspect loading state and verification badge icons.
- **Observed Behavior:** Plain `<p>Loading...</p>`, `11px` metadata text, and decorative warning icon missing `aria-hidden="true"`.
- **Expected Behavior:** `LoadingSkeleton`, `>= 12px` typography, and `aria-hidden="true"` on decorative icons.
- **Redesign / Fix Strategy:** Apply `LoadingSkeleton` and `StatusBadge`.

---

### 3.10 Settings & Accessibility (`SettingsView.tsx`, `App.tsx`)

*(Note: `AUD-SHL-08` unpersisted `haq:prefs:v1` preferences and `AUD-SHL-09` `SettingsView` raw `setResponseMode` prop also directly affect `SettingsView.tsx`.)*

#### `AUD-SET-01` (`P1`) — Unhandled `Notification.requestPermission()`, Missing `role="status"` & Silent Unsupported TTS `[ref: WS-17]`
- **Screen / File:** Settings (`frontend/src/components/SettingsView.tsx:61,122-135,179,229,254-258`)
- **Reproduction:** Request notification permission in restricted browser context, wipe local data, or open Settings on a browser without `speechSynthesis`.
- **Observed Behavior:** `Notification.requestPermission()` (`line 61`) lacks `try/catch`; `notifInfo` (`line 179`) and `wipedDone` (`line 255`) lack `role="status"`; wipe confirm (`line 229`) lacks `role="alert"`/`ConfirmDialog`; TTS test button (`line 122`) vanishes silently when unsupported without explanation.
- **Expected Behavior:** Safe `try/catch`, `SuccessBanner`/`AlertBanner` (`role="status"`/`ConfirmDialog`), and clear unsupported-TTS notice.
- **Redesign / Fix Strategy:** Wrap permission request safely, use `ConfirmDialog` for `"Delete All Local Device Data"`, and render `SuccessBanner` / `AlertBanner`.

#### `AUD-SET-02` (`P1`) — Sub-44px Notification Button & Wipe Confirm Controls `[ref: WS-06]`
- **Screen / File:** Settings (`frontend/src/components/SettingsView.tsx:173,238,246`)
- **Reproduction:** Measure tap targets in `settings_en_390` and during wipe confirmation.
- **Observed Behavior:** `"Check Browser Notification Permission"` measured **`204x42px` / `271x42px`** (`< 44px`); wipe confirm/cancel buttons use `py-1.5` (`~30px` h).
- **Expected Behavior:** All controls `>= 44px`.
- **Redesign / Fix Strategy:** Replace with `Button` (`min-h-[44px]`) and `ConfirmDialog`.

#### `AUD-SET-03` (`P2`) — Single Blind Text-Scale Toggle & Stuck `"checking"` Health Status Offline `[ref: WS-21, WS-24]`
- **Screen / File:** Settings (`frontend/src/components/SettingsView.tsx:82-120,130,208-212`)
- **Reproduction:** Inspect Language/Text Scale controls in Settings, or load Settings when backend `/api/v1/health` is unreachable.
- **Observed Behavior:** Text scale cycles via one button (`NORMAL -> LARGE -> XLARGE`) instead of explicit segmented choices (`A` / `A+` / `A++`); health badge displays `"checking"` indefinitely when `health` is null/offline; volume icon (`line 130`) omits `aria-hidden="true"`.
- **Expected Behavior:** Clear segmented controls (`Tabs`/button group) for Language and Text Scale, explicit offline/unavailable health state, and `aria-hidden="true"` on decorative icons.
- **Redesign / Fix Strategy:** Implement explicit segmented selectors and offline health indicator (`StatusBadge` tone `warn`/`neutral`).

---

### 3.11 PWA & Vite Build Configuration (`vite.config.ts`, `index.html`)

#### `AUD-PWA-01` (`P2`) — SVG-Only `any maskable` Manifest Icon, Unprecached Webfont & No API Runtime Caching `[ref: WS-25]`
- **Screen / File:** PWA / Build (`frontend/vite.config.ts:13-33`, `frontend/index.html:1-18`, `frontend/public/` containing only `haq-icon.svg`)
- **Reproduction:** Inspect `frontend/vite.config.ts` and `dist/manifest.webmanifest`.
- **Observed Behavior:**
  - `vite.config.ts:22-29` registers only `/haq-icon.svg` with combined `purpose: 'any maskable'` (no `192x192` / `512x512` PNG fallback; combined `any maskable` risks outer-ring cropping on Android launchers).
  - `workbox.globPatterns` includes `woff2`, yet neither Google Fonts nor local `.woff2` files exist in `frontend/public/fonts/`.
  - No Workbox `runtimeCaching` rule exists for `/api/v1/{domains,directory,sources}` to aid offline reference lookups.
- **Expected Behavior:** Separate `any` and `maskable` icon definitions (with PNG fallbacks if added), documented font caching/fallback, and safe `NetworkFirst` runtime caching for static reference registries (never caching `POST /api/v1/guide` or user PII).
- **Redesign / Fix Strategy:** Preserve `VitePWA` build, refine manifest icon purposes/font loading, and optionally cache read-only reference endpoints (`GET /api/v1/{domains,directory,sources}`).

---

## 4. Summary Matrices

### 4.1 WCAG 2.2 AA Contrast Failures Table (Default & `.high-contrast`)

| Theme | Defect ID | Element / Token Pair | Foreground | Background | Computed Ratio | WCAG 2.2 Requirement | Status |
|---|---|---|---|---|---|---|---|
| `.high-contrast` | `AUD-SHL-01` | Cases count badge `"1"` (`AccessibilityBar.tsx:201`) | `#FFFFFF` (`text-white`) | `#FACC15` (`--haq-accent`) | **1.53:1** | `>= 4.5:1` (SC 1.4.3) | **FAIL** |
| `.high-contrast` | `AUD-SHL-01` | Safe CTAs: `15100`, `1076`, `Available`, `Directory tel:` | `#FFFFFF` (`text-white`) | `#22C55E` (`--haq-safe`) | **2.28:1** | `>= 4.5:1` (SC 1.4.3) | **FAIL** |
| `.high-contrast` | `AUD-SHL-01`, `AUD-EMG-01` | Danger CTAs: `112`, `181`, `1098`, `1930`, `1090`, `EmergencyBanner`, Wipe confirm | `#FFFFFF` (`text-white`) | `#FF4D4D` (`--haq-danger`) | **3.27:1** | `>= 4.5:1` (SC 1.4.3) | **FAIL** |
| Default (`:root`) | `AUD-SHL-05`, `AUD-EMG-01` | `--haq-border` on `--haq-bg` (`index.css:9`) | `#D8CFC0` | `#FAF8F4` | **1.46:1** | `>= 3.0:1` (SC 1.4.11 UI border) | **FAIL** |
| Default (`:root`) | `AUD-SHL-05` | `--haq-border` on `--haq-surface` (all inputs/selects/buttons) | `#D8CFC0` | `#FFFFFF` | **1.54:1** | `>= 3.0:1` (SC 1.4.11 UI border) | **FAIL** |
| Default (`:root`) | `AUD-GUD-02` | `distinction_note` (`GuidanceView.tsx:416`) | `#C2410C` (`--haq-accent`) | `#F2EDE4` (`--haq-surface-muted`) | **4.44:1** | `>= 4.5:1` (SC 1.4.3 normal text) | **FAIL** |

### 4.2 Orphaned Form Inputs Inventory (`28` App-Wide Inputs Missing `<label>` / `aria-label`)

| Screen | Count | `file:line` Citations | Field Inventory |
|---|---|---|---|
| `GuidanceView` | **1** | `GuidanceView.tsx:583-594` | `followUpText` (`input[type="text"]`, placeholder only) |
| `DraftModal` | **6** | `DraftModal.tsx:198-246` | `applicantName`, `address`, `departmentOrSeller`, `referenceNumber`, `durationOrDate`, `amount` |
| `CasesView` | **11** | `CasesView.tsx:336-353`, `597-653`, `750-774` | `newTitle`, `newSummary` (2); `stepTitle`, `stepRef`, `stepDept`, `stepNextDate` (`title`-only), `stepResponse`, `stepNotes` (6); `remTitle`, `remDate` (no label/placeholder), `remNote` (3) |
| `ChecklistView` | **8** | `ChecklistView.tsx:307-314`, `329-345` | 6x default row `obtained_from` inputs (`Note: obtained from / location`) + `customLabel` + `customWhere` (2) |
| `DirectoryView` | **1** | `DirectoryView.tsx:187-198` | Directory search `input` (`placeholder` only) |
| `SourcesView` | **1** | `SourcesView.tsx:86-97` | Sources search `input` (`placeholder` only) |
| **Total** | **28** | *(+ dynamically grows with extra checklist rows)* | All 28 confirmed across `audit_results.json` (`cases_en_*`: 11, `documents_*`: 8, `draft_modal_*`: 7 incl. background `followUpText`, `directory_*`: 1, `sources_*`: 1) |

### 4.3 Sub-44px Touch Targets Summary (`< 44x44px`)

| Area | Measured Sizes (`audit_results.json` & Source) | Affected Elements |
|---|---|---|
| **Shell (`AccessibilityBar`)** | `40px` h, `42px` h, `42x44px` | Brand home button (`40px`), all 6 `<nav>` tabs (`42px`), mobile Clear icon button (`42x44px`) |
| **Home (`IntakeBar`)** | `21px` h, `40px` h, `42px` h | Inner location `<select>` (`21px`), Guided Helper toggle (`40px`), 4 helper inputs/selects (`42px`) |
| **Guidance (`GuidanceView`)** | `16px` h, `38px` h, `42px` h | Raw URL links (`16px`), epistemic toggle (`16px`), mode/Save/Checklist buttons (`38px`), contact `tel:` / Official Site (`42px`) |
| **DraftModal** | `~30px` h, `40px` h | Overwrite confirm/cancel buttons (`py-1.5` ~`30px`), Retry button (`40px`) |
| **CasesView** | `16x16`, `20x20`, `28x28`, `30–42px` h | Reminder delete (`16x16`), step complete (`20x20`), step edit/delete (`28x28`), wipe confirm (`~30px`), Save/Cancel (`34px`), filter/action/status (`38px`), reminder inputs/button (`40px`), New Case/Wipe/timeline inputs (`42px`) |
| **ChecklistView** | `16x16`, `36px` h, `42px` h | Remove custom item (`16x16`), `Available`/`Unavailable`/`N/A` toggles & `obtained_from` inputs (`36px`), `<select>`s & custom form (`42px`) |
| **DirectoryView** | `26px`, `36px` h, `40px` h, `42px` h | Recently Viewed chips (`~26px`), `"All"` (`41x36`) & 15 category pills (`36px`), card `tel:`/`Official Portal`/`Retry` (`40px`), emergency links & `<select>`s (`42px`) |
| **SourcesView** | `16px` h, `40px` h, `42px` h | `"Open Official Link"` links (`119x16px` / `126x16px`), `"Retry"` (`40px`), 3 `<select>`s (`42px`) |
| **SettingsView** | `~30px` h, `42px` h | Wipe confirm/cancel (`~30px`), `"Check Browser Notification Permission"` (`204x42px` / `271x42px`) |

### 4.4 Priority Remediation Roadmap (Mapping to Milestones M2–M5)

| Milestone | Scope | Defect IDs Resolved |
|---|---|---|
| **M2 — Tokens, Primitives, Storage, API & Shell** | `index.css`, `index.html`, `types.ts`, `storage/*`, `api/client.ts`, `components/ui/*`, `AccessibilityBar.tsx`, `EmergencyBanner.tsx`, `App.tsx` | `AUD-SHL-01`..`AUD-SHL-11`, `AUD-EMG-01`, `AUD-DIR-01` (`fetchDomainsRegistry` & `DomainInfo` normalization) |
| **M3 — Home, Guidance & DraftModal** | `IntakeBar.tsx`, `GuidanceView.tsx`, `DraftModal.tsx`, `speech/adapter.ts` | `AUD-SHL-12`, `AUD-HOM-01`..`AUD-HOM-05`, `AUD-GUD-01`..`AUD-GUD-07`, `AUD-DRF-01`..`AUD-DRF-05` |
| **M4 — Workspace & Reference Screens** | `CasesView.tsx`, `ChecklistView.tsx`, `DirectoryView.tsx`, `SourcesView.tsx`, `SettingsView.tsx` | `AUD-CAS-01`..`AUD-CAS-07`, `AUD-CHK-01`..`AUD-CHK-05`, `AUD-DIR-02`..`AUD-DIR-05`, `AUD-SRC-01`..`AUD-SRC-03`, `AUD-SET-01`..`AUD-SET-03` |
| **M5 — PWA Polish, E2E & Live Validation** | `vite.config.ts`, `tests/e2e/*`, 7 live journeys (`360px`–`1440px`, EN/HI, Gemini + error states), final reports | `AUD-PWA-01` + live regression verification of all 54 `AUD-*` items |
