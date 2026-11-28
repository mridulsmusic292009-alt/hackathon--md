# HAQ 2.0 — Part 5B Frontend Project Understanding

## 1. Existing Frontend Architecture Reviewed
- **Shell & Navigation (`frontend/src/App.tsx`, `frontend/src/components/AccessibilityBar.tsx`)**:
  - 6 top-level views: `home`, `cases`, `documents`, `directory`, `sources`, `settings`.
  - Bilingual switcher (`hi` / `en`), text scaling (`A` / `A+` / `A++`), High Contrast toggle, local-only data purge (`clearAllHaqLocalData`).
- **Cases & Reminders (`frontend/src/components/CasesView.tsx`, `frontend/src/storage/casesStore.ts`)**:
  - Supports local-first `CitizenCase` storage (`haq:cases:v1`) with 7 UI statuses, manual timeline step creation/editing/completion, and in-browser reminders (`haq:cases:v1`).
- **Documents (`frontend/src/components/ChecklistView.tsx`)**:
  - Topic-based or case-linked document checklist backed by `POST /api/v1/checklist`, tracking personal status (`available` / `unavailable` / `not_applicable`) without server binary uploads.
- **Drafts (`frontend/src/components/DraftModal.tsx`)**:
  - Modal sheet launched from `GuidanceView.tsx` calling `POST /api/v1/draft`, supporting placeholder detection, edit-overwrite confirmation, clipboard copy, and `.txt` download.
- **Service Directory (`frontend/src/components/DirectoryView.tsx`)**:
  - Searchable/filterable portal and helpline directory backed by `GET /api/v1/directory`, keeping `112` emergency access pinned and browser-local recently viewed shortcuts (`haq:directory:recent:v1`).

## 2. Verified Part 5A Backend Contracts (`/api/v1/action-centre/*`)
Inspected directly in `backend/src/routes/actionCentre.js` and `backend/src/actionCentre/*.js` (`npm test` passing `62/62`):
- `POST /api/v1/action-centre/schemes/assist` — queries curated/universal scheme records and evaluates tentative eligibility (`potentially_eligible`, `additional_information_required`, `not_enough_evidence_to_determine`, `apparently_not_eligible`) with `guarantees_approval: false`.
- `GET /api/v1/action-centre/authorities` — returns verified authorities with `coverage_note`, `service_scope`, `institution_group`, `source_name`, `last_verified_at`, and non-fabricated state boundaries.
- `POST /api/v1/action-centre/drafts/prepare` — resolves all 10 template types plus aliases, returning `is_draft_only: true`, `submitted_externally: false`, `is_legal_advice: false`, `editable_placeholders[]`, `missing_details[]`, `sources[]`, and optional case attachment via `x-citizen-token`.
- Private owner-isolated routes (`/cases/*`, requiring `x-citizen-token` >= 16 chars, stored ephemeral in-memory `retention_policy: 'ephemeral_session_only'`, `upload_supported: false`, `delivery_channel: 'in_app'`):
  - `GET/POST/PATCH/DELETE /cases`
  - `POST /cases/:caseId/action-plan`, `PATCH /cases/:caseId/action-plan/:stepId`
  - `POST/PATCH/GET /cases/:caseId/documents` and `/documents/missing`
  - `GET/POST/DELETE /cases/:caseId/reminders` (supporting `citizen_follow_up`, `verified_official_deadline` with `source_id`, `document_preparation`, `pending_action`, `authority_follow_up`).

## 3. Gaps Identified & Part 5B Integration Plan
1. **No frontend Scheme Discovery UI**: Add `SchemeDiscoveryView.tsx` inside the Services (`directory`) section without cluttering top-level navigation.
2. **No persistent standalone Draft Workspace**: Add `DraftWorkspace.tsx` inside Documents (`ChecklistView.tsx`) + **Save to Drafts** in `DraftModal.tsx` so citizens can generate, edit, review placeholders, download, and revisit saved drafts linked to cases with the explicit non-submission notice.
3. **Document Centre distinction**: Clarify `required` (`source_specified`) vs `optional` (`commonly_useful`) vs `missing`, and explicitly state no files are uploaded or officially verified by Haq.
4. **My Cases close/reopen, user notes, related drafts, sources & reminder types**: Enrich `CasesView.tsx` with actual completed-step counts, close/reopen controls, personal notes, linked drafts/sources, editable reminders with `User-selected` vs `Official deadline` distinction (in-app only), and optional best-effort `x-citizen-token` session sync.
5. **Navbar responsive polish & Directory traceability**: Display `coverage_note`, `service_scope`, and date-backed verification badges in `DirectoryView.tsx`, and fix `md` intermediate-width wrapping in `AccessibilityBar.tsx`.
