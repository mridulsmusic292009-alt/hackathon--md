# Haq (हक़) 2.0 — Part 2B Frontend Audit

**Audit Date:** 2026-11-28  
**Scope:** Complete pre-implementation audit of the existing Haq frontend (`frontend/src/*`), Part 1B documentation, Part 2A backend API contracts (`backend/src/routes/adminCollection.js`, `backend/src/collection/*`), authentication/authorisation model, navigation, reusable UI components, and baseline build/test health.

---

## 1. Existing Frontend Architecture & Public-Facing Preservation

| Area | Current State | Part 2B Constraint |
|---|---|---|
| **Entry & Routing** | `frontend/src/main.tsx` mounts `<App />` directly without a router; `backend/server.js` serves `frontend/dist/index.html` on all non-`/api/*` routes (`app.get('*', ...)`). | Route `/admin` (and `/admin/*`) via `window.location.pathname.startsWith('/admin')` using lazy-loaded `AdminApp` so ordinary citizens on `/` never see or download administrative controls. |
| **Public Citizen Navigation** | `AccessibilityBar.tsx` renders 6 public tabs (`Home`, `My Cases`, `Documents`, `Services`, `Help & Sources`, `Settings`) plus `Emergency 112`, `Legal Aid 15100`, `A/A+/A++`, High Contrast, and Hindi/English toggle. | Preserve 100% unchanged. Do not add admin links or source-management controls to public citizen navigation or public `SourcesView.tsx`. |
| **Design System & Tokens** | `frontend/src/index.css` defines Indian public-service tokens (`--haq-bg: #FAF7F2`, `--haq-surface: #FFFFFF`, `--haq-navbar-bg: #0F2F5F`, `--haq-accent: #137333`, `--haq-warn: #92400E`, `--haq-danger: #B42318`, `.high-contrast`, `data-text-scale`). | Reuse existing CSS variables and add a muted teal accent token (`#0F766E` / `#F0FDFA`) strictly for operational admin accents while preserving light backgrounds, crisp tables, and restrained status tones. |
| **Reusable UI Primitives** | `frontend/src/components/ui/` provides `Button`, `IconButton`, `Card`, `PageHeader`, `NavItem`, `FormField`, `Input`, `Select`, `Textarea`, `Tabs`, `StatusBadge`, `AlertBanner`, `Modal`, `ConfirmDialog`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `SuccessBanner`, `InfoPanel`, `Tooltip`. | Reuse directly across all admin views (`ConfirmDialog` for activation/deactivation and manual sync/retry confirmations, `Modal` for source forms and detail drawers, `StatusBadge` for verification/job states). |
| **Part 1B Baseline** | `docs/HAQ_PART1_FRONTEND_AUDIT.md` and `docs/HAQ_PART1_FRONTEND_IMPLEMENTATION.md` confirm open-ended citizen guidance, runtime API validation (`validateGuideApiResponse`), `INDIA_JURISDICTIONS` (37 codes), and zero horizontal overflow (`360px`–`1440px`). | Preserve all Part 1 APIs, `App.tsx`, `GuidanceView.tsx`, `CasesView.tsx`, `ChecklistView.tsx`, `DirectoryView.tsx`, `SourcesView.tsx`, `SettingsView.tsx`, and `DraftModal.tsx`. |

---

## 2. Actual Part 2A Backend API Contracts

Mounted in `backend/src/routes/api.js` at `/api/v1/admin/collection` (`createAdminCollectionRouter()` in `backend/src/routes/adminCollection.js`):

| Method & Path | Query / Body | Response Contract | Notes |
|---|---|---|---|
| `GET /api/v1/admin/collection/sources` | `?jurisdiction_code=&active_only=true` | `{ total: number, sources: CollectionSource[] }` | Returns all 20-field `CollectionSourceSchema` records (8 seeded official sources by default). |
| `POST /api/v1/admin/collection/sources` | `CollectionSourceSchema` JSON body | `201 { source }` or `400 { error, details? }` | Upserts by `source_id` (supports Add, Edit Metadata, and Activate/Deactivate). Enforces HTTPS official-domain SSRF policy (`validateSafeSourceUrl`) and valid Indian `jurisdiction_code`. |
| `GET /api/v1/admin/collection/documents` | `?source_id=&jurisdiction_code=` | `{ total: number, documents: CollectionDocument[] }` | Returns 19-field metadata + `content_text`, `quality_report`, `lifecycle_status`, `verification_status`, `supersession_status`. |
| `GET /api/v1/admin/collection/documents/:documentId/versions` | Path `:documentId` | `{ document_id, total, versions: DocumentVersion[] }` | Returns archived historical versions (`version_id`, `document_version`, `content_hash`, `content_text`, `retrieved_at`, `archived_at`, `supersession_status`). |
| `POST /api/v1/admin/collection/ingest/:sourceId` | Path `:sourceId` | `200` (`ok: true`) or `422` (`ok: false`) `{ ok, job, action?, document?, diff?, error?, source_unavailable? }` | Runs permitted manual ingestion/reprocessing for one registered source. |
| `POST /api/v1/admin/collection/monitor/run` | None | `200 { ran_at, checked_count, succeeded_count, failed_count, results[] }` | Runs scheduled monitoring across due active sources. |
| `POST /api/v1/admin/collection/jobs/:jobId/retry` | Path `:jobId` | `200` / `422` `{ ok, job, error? }` or `404 { error }` | Retries a failed job's source via `SourceMonitor.retryFailedJob`. |
| `GET /api/v1/admin/collection/jobs` | None | `{ total: number, jobs: IngestionJob[] }` | Returns up to 200 recent ingestion jobs with `job_id`, `source_id`, `started_at`, `finished_at`, `retrieved_count`, `succeeded_count`, `failed_count`, `duplicate_count`, `error_info`, `status`, `trigger_type`. |
| `GET /api/v1/admin/collection/coverage` | None | `{ total_sources, active_sources, total_documents, awaiting_review_documents, total_historical_versions, total_jobs, failed_jobs, db_errors_count, by_jurisdiction, recent_changes[] }` | Real backend aggregates plus `recent_changes[]` (`change_id`, `source_id`, `document_id`, `from_version`, `to_version`, `diff`, `detected_at`). |

Supporting read-only endpoints already available:
- `GET /api/v1/health` (server AI mode, RAG store mode, privacy policy).
- `GET /api/v1/knowledge/jurisdictions` (canonical Central + 28 States + 8 UTs metadata, mirrored in `frontend/src/data/jurisdictions.ts`).

---

## 3. Authentication, Authorisation & Backend Constraints Audit

1. **Token-Based Backend Protection (`requireAdminAuth` in `backend/src/collection/security.js`):**
   - When `HAQ_ADMIN_TOKEN` is unset on the backend, every `/api/v1/admin/collection/*` route returns HTTP `503` (`"Administrative collection endpoints are disabled until HAQ_ADMIN_TOKEN is configured."`).
   - When `Authorization: Bearer <token>` (or `x-admin-token`) is missing or invalid, every route returns HTTP `401` (`"Unauthorized: valid admin credentials required for source management and ingestion."`).
   - Comparison uses `crypto.timingSafeEqual`.
2. **Identified Auth & Contract Constraints (No Fake Auth / No Invented Endpoints):**
   - There is no multi-user identity provider, role table, or `POST /auth/login` endpoint; authentication is verified by submitting the administrator's bearer token to `GET /api/v1/admin/collection/coverage`.
   - The frontend will store the verified admin token only in memory + `sessionStorage` (`haq:admin:token:v1`, cleared on Sign Out or `401` expiry — never in `localStorage` or URL parameters).
   - `backend/server.js` enforces `60 req/min` on `/api/*`; therefore, the admin dashboard will fetch on demand and on mutations with explicit Refresh controls rather than aggressive background polling.
   - No backend endpoint exists to delete sources permanently or mutate document `verification_status` directly; source deactivation uses `POST /api/v1/admin/collection/sources` with `active: false`, preserving audit history.

---

## 4. Baseline Build & Test Status (Pre-Part 2B)

- `npm test` (`HAQ_DISABLE_LIVE_AI=true`): **54/54 passing** across 10 test suites (including `tests/haq-part2a-knowledge-collection.test.js`).
- `npm run build:frontend` (`tsc -b && vite build`): **PASSED** (`0` TypeScript errors, `dist/assets/index-BN63LsG8.css` `42.04 kB`, `dist/assets/index-CbJxHXzU.js` `551.60 kB`, PWA precache generated).
