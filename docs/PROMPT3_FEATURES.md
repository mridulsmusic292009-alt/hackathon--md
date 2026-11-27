# Haq (हक़) — Prompt 3 Features & Upgrades

**Date:** 2026-11-23  
**Frontend Stack:** React 19 + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa`  
**Backend Stack:** Node.js + Express (`backend/server.js`) + `@google/genai` + Local JSON / Optional `pgvector` RAG

---

## 1. Navigation & Core Architecture

- **Unified 6-Tab Navigation (`AccessibilityBar.tsx`):** Clean responsive navigation bar across **Home (`होम / पूछें`)**, **My Cases (`मेरे मामले` with live due/overdue reminder count badge)**, **Documents (`दस्तावेज़`)**, **Directory (`हेल्पलाइन/पोर्टल`)**, **Sources (`आधिकारिक स्रोत`)**, and **Settings (`सेटिंग्स`)**, alongside always-visible **Emergency `112`**, **हिन्दी / English**, **Text Scale (`A / A+ / A++`)**, and **High Contrast** controls.
- **Offline Awareness Banner (`App.tsx`):** Detects browser `online`/`offline` events and informs users that saved cases/checklists remain accessible locally and emergency `112` calls remain active.

## 2. Implemented Features

### Feature 1 — My Cases / मेरे मामले (`frontend/src/components/CasesView.tsx`)
- Browser-local CRUD (`casesStore.ts` + `localStore.ts` with automatic in-memory fallback if `localStorage` is restricted).
- One-tap **"Save to My Cases"** directly from any Guidance response (pre-populating workflow steps and document checklist), plus manual **"New Case"** creation.
- Track statuses: `new`, `understanding`, `action_required`, `waiting_response`, `follow_up_required`, `resolved`, `archived`.
- Archive, unarchive, delete individual cases, reopen saved guidance on Home, and wipe all local browser data with two-step confirmation.

### Feature 2 — Action Tracker & Case Timeline (`CasesView.tsx`)
- Interactive step-by-step timeline inside each case with completion toggles, dates, docket/reference numbers, department/office name, response received, next follow-up date, and notes.
- Explicit provenance tags on every entry: `official_source_verified` (*Official source procedure*), `haq_guidance` (*Based on Haq guidance*), and `citizen_entry` (*Your recorded entry*).

### Feature 3 — Documents & Evidence Checklist (`ChecklistView.tsx`, `POST /api/v1/checklist`)
- Topic-specific and case-linked document preparation checklists with **zero file uploads**.
- Distinguishes **`source_specified`** (*Mentioned in official source*) from **`commonly_useful`** (*Commonly helpful*) and **`custom`** user items.
- Interactive status toggles (`available` / `unavailable` / `not_applicable`), `"obtained from"` personal notes, and custom item addition/removal.

### Feature 4 — Guided Intake Helper (`IntakeBar.tsx`, `orchestrator.js`)
- Keeps Home uncluttered (`"अपनी परेशानी बताइए"` / `"Tell us your problem"`) by default, with a 1-tap toggle for optional non-blocking context (`started_when`, `department_or_party`, `already_applied`, `written_response`) passed cleanly in `intake_context`.
- Retains full STT voice input (`hi-IN` / `en-IN`), transcript verification card, everyday cross-domain starter prompts, and unmount/clear cleanup.

### Feature 5 — Guidance Modes & Rule-Based Verification (`GuidanceView.tsx`, `backend/src/workflows/verification.js`)
- **3 Response Modes:** **Simple Explanation (`simple`)**, **Detailed Guidance (`detailed`)**, and **Quick Action Plan (`quick_action`)**, grounded in the same verified sources.
- **Rule-Based Verification Badges (No Fake AI `%`):** Displays `official_source_identified`, `local_verification_required`, `additional_info_needed`, `human_assistance_recommended`, and `source_recheck_advised`, plus an expandable **"What is grounded / Depends on your facts / Needs local verification"** breakdown.

### Feature 6 — Official Source Explorer (`SourcesView.tsx`, `GET /api/v1/sources`)
- Browse and filter all `41` curated records by keyword, source type (`legislation`, `scheme`, `portal`, `notification`), jurisdiction (`central`, `uttar_pradesh`), and domain.
- Shows issuing authority, section reference, effective date, amendment status, last verified date, `>180`-day staleness indicators (`verification_warning`), plain summaries, and direct official links.

### Feature 7 — Smart Follow-Up Reminders (`CasesView.tsx`, `casesStore.ts`)
- Add, complete, and delete dated follow-up reminders per case with automatic **Overdue** and **Due Today** classification surfaced on both My Cases and the top navigation badge.
- Includes an optional open-session `Notification.requestPermission()` helper while explicitly disclosing that background server push notifications are not active when the browser is closed.

### Feature 8 — Enhanced Multilingual & Voice Playback (`GuidanceView.tsx`, `speech/adapter.ts`, `App.tsx`)
- Language switching (`हिन्दी` <-> `English`) preserves active case context and uses `action_intent: 'translate'` so guidance re-renders accurately in the chosen language.
- Upgraded TTS speech controls supporting **Play**, **Pause**, **Resume**, and **Stop**, with automatic speech reset when changing guidance results or unmounting.

### Feature 9 — Smart Service Directory Upgrades (`DirectoryView.tsx`, `GET /api/v1/directory`)
- Top **Immediate Emergency Helplines** bar (`112`, `181`, `1090`, `1098`, `1930`, `14567`, `15100`), browser-local **Recently Viewed** strip, `250ms` debounced keyword search (matching service names, descriptions, phone numbers, source names, and jurisdiction codes), level/domain/category filters, explicit `Helpline | Portal | Office | Info` badges, omitted null fields, and retryable error states.

### Feature 10 — Settings & Privacy Controls (`SettingsView.tsx`)
- Centralized accessibility controls (language, `A / A+ / A++` text scale, high contrast, default jurisdiction, default response mode, voice playback test, browser notification check), honest privacy disclosures, system status snapshot, and confirmed **Delete All Local Device Data**.
