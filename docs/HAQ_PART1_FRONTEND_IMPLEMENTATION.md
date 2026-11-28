# Haq (हक़) 2.0 — Part 1B Universal Intelligence Frontend Implementation

**Last Updated:** 2026-11-28  
**Scope:** Part 1B functional frontend upgrade integrating the Part 1A Universal Intelligence Backend (`POST /api/v1/guide`, `GET /api/v1/sources`, `GET /api/v1/knowledge/jurisdictions`, `GET /api/v1/health`) while preserving Haq's Indian civic design system, accessibility standards, and Citizen Workspace features.

---

## 1. Category Restrictions Removed (`App.tsx`, `IntakeBar.tsx`, `HomeInfo.tsx`, `ChecklistView.tsx`)

- **Open-Ended Primary Prompt (`frontend/src/App.tsx`):**
  - Replaced `"Haq · Citizen Rights Portal"` hero headline with `"Tell us your problem. We'll help you understand what to do next."` / `"अपनी समस्या बताएं — हम आपको आगे का रास्ता समझाएंगे।"` paired with a subtle `"Haq (हक़) · Citizen Rights & Public-Service Assistance"` kicker.
  - Replaced `"10 Citizen Domains"` in the floating metrics strip with `States, UTs & Central` (`37`) and `Official Sources` (`67` total registry sources from `health.universal_knowledge.total_registry_sources`).
  - Updated hero quick-example strip (`"Try an example (any issue) :"`) to include open-ended tenancy/deposit, multi-issue salary+threat, passport/e-challan, pension, and UPI fraud examples.
- **Dead Category Code Removed & Example Starters Added (`frontend/src/components/IntakeBar.tsx`):**
  - Removed the unused `CATEGORIES` grid and `showCategories` toggle.
  - Added 4 optional quick-fill pills (`Landlord Deposit`, `Unpaid Salary + Threat`, `Hinglish Example`, `Govt Notice / Delay`) with `min-h-[44px] min-w-[44px]` touch targets that populate `#haq-problem-input` without locking users into any topic.
  - Added an inline privacy & non-filing explanation directly beneath the form (stateless chat, PII redaction before AI calls, never auto-submits complaints).
  - Pre-populated all 28 Indian States and 8 Union Territories in `#haq-location-select` (via `frontend/src/data/jurisdictions.ts`, matching `legal-knowledge/registry/jurisdictions_india.json`) without adding eager network requests on mount, and mirrored the selector in `SettingsView.tsx` (`#settings-location`).
- **Optional Shortcuts Framing (`HomeInfo.tsx`, `ChecklistView.tsx`):**
  - Reframed the 8 homepage tiles as `"Optional Popular Shortcuts — Or Describe Any Problem Above"` (`"वैकल्पिक लोकप्रिय उदाहरण — या ऊपर कोई भी समस्या लिखें"`).
  - Added `"Any Other Problem (General Records)"` (`general_other`) to `ChecklistView.tsx` alongside existing topics.

---

## 2. Part 1A Contracts & Runtime API Validation (`types.ts`, `client.ts`, `prefsStore.ts`, `casesStore.ts`)

- **Extended Type Contracts (`frontend/src/types.ts`):**
  - Added `OrchestrationAction`, `ConnectedIssue`, `QueryUnderstanding`, `OrchestrationDecision`, `RetrievedPassage`, `EvidenceReference`, `SupersededNotice`, `DiscoveredSource`, `ConflictWarning`, and `JurisdictionRegistryItem`.
  - Extended `GuidanceResponse` and `HealthResponse` with Part 1A additive fields.
- **Runtime API Validation (`frontend/src/api/client.ts`):**
  - Added `validateGuideApiResponse(raw: unknown)` to verify `POST /api/v1/guide` discriminated union payloads (`emergency`, `needs_clarification`, `guidance_ready`, `unverified_jurisdiction`, `insufficient_sources`) at runtime, throwing `HaqApiError('validation', ...)` on malformed server responses.
  - Added `fetchJurisdictions()` (`GET /api/v1/knowledge/jurisdictions`) and extended `fetchSources()` with `include_universal` and `include_historical` query parameters.
- **Storage Updates (`prefsStore.ts`, `casesStore.ts`):**
  - `prefsStore.ts` safely persists any validated Indian State/UT `locationChoice` across reloads.
  - `casesStore.ts` (`createCaseFromGuidance`) captures open-ended `connected_issues` (`domain_hint` / `subject`) in saved cases alongside `detected_issues`.

---

## 3. Universal Conversation, Clarification & Answer Presentation (`App.tsx`, `GuidanceView.tsx`, `SourcesView.tsx`)

- **Clarification Flow (`App.tsx`, `GuidanceView.tsx`):**
  - Kept one-tap `quick_options` buttons on `needs_clarification` cards and added `#haq-clarify-custom-input` so citizens can type a custom reply in their own words.
  - Added an inline **What Information Is Missing** (`InfoPanel`, `tone="warn"`) block in `GuidanceView.tsx` surfacing `query_understanding.missing_information` and one-tap jurisdiction quick-clarify buttons (`Uttar Pradesh (Lucknow)`, `Central Government`, `Another State (Outside UP)`) whenever `jurisdiction.level === 'unknown'`.
- **Dynamic Multi-Issue, Context & Transition Rendering (`GuidanceView.tsx`):**
  - Dynamically merges `detected_issues` and `query_understanding.connected_issues` into `combinedIssues` without any hardcoded topic list, and shows a clear unverified-state summary note when `!data.jurisdiction.verified`.
  - Displays detected `Hinglish understood` script cue, `people_and_institutions`, `dates_and_circumstances`, and `local_tier` badges (`Gram Panchayat`, `Municipal Body`, `District / Tehsil`, `Court / Tribunal`).
  - Renders `superseded_notices` (`Updated Law / Portal Transition Notice` for IPC/CrPC/IEA -> BNS/BNSS/BSA 2023), `conflict_warnings`, `needs_current_information` verification alerts, and `orchestration_decision.retrieval_errors` fallback notices.
  - Infers follow-up intent (`simpler`, `summarize`, `explain_step`, `correct`, or `add_detail`) on custom follow-up questions and formats unknown `draft_types` cleanly.
  - Updated `insufficient_sources` banner copy to remove `"pre-verified topic packs"` wording.
- **Strict Honest Source Verification (`GuidanceView.tsx`, `SourcesView.tsx`):**
  - Added `evaluateSourceGroundStatus()` checking `issuing_authority`, valid `https://` `official_url`, non-repealed/non-superseded `amendment_status`, and `<= 180`-day verification freshness before rendering green `Verified` status.
  - Displays `effective_date`, `last_verified_at`, and matched `retrieved_passages` excerpts inside `Official Sources`.
  - Renders `discovered_sources` in a separate `Additional Official-Domain Portals (Unverified — Confirm Directly)` section with amber `Unverified (Newly Discovered)` badges (`verified={false}`), never conflating them with verified sources.
  - Added `Include Universal Sources (All Subjects)` and `Include Historical Laws (IPC / CrPC / IEA)` toggle buttons in `SourcesView.tsx` while preserving the default `41 curated source(s)` view.

---

## 4. Accessibility & Responsive Polish (`AccessibilityBar.tsx`, `NavItem.tsx`)

- Adjusted `NavItem` bar padding (`px-3 py-2.5 lg:px-3.5`) and `AccessibilityBar` `Legal Aid 15100` / language toggle spacing (`whitespace-nowrap shrink-0`) so the desktop navy navigation bar fits on a single row at `1280px`.
- Preserved `>= 44x44px` touch targets across all new interactive controls, strict `h1 -> h2 -> h3` heading order, `html[data-text-scale]` (`A` / `A+` / `A++`), `.high-contrast` tokens, Hindi/English typography parity, and zero horizontal overflow from `360px` to `1440px`.
