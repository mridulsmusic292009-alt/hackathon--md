# Haq (हक़) 2.0 — Part 2B Administrative Knowledge Management Dashboard

**Last Updated:** 2026-11-28  
**Entry Route:** `/admin` (lazy-loaded `frontend/src/admin/AdminApp.tsx`; public citizen routes on `/` remain completely isolated)

---

## 1. Purpose & Public Separation

Haq's Part 2B Knowledge Management Console gives authorised system administrators an operational workspace to register official government sources, monitor automated and manual ingestion jobs, inspect document version history, and track realistic jurisdiction coverage across India.

- **Strict Public Isolation:** Citizens accessing `/` load only `App.tsx` and never download the admin bundle (`AdminApp-*.js`) or see administrative links or controls.
- **Indian Civic Operational Styling:** Light ivory background (`#FAF7F2`), institutional navy header (`#0F2F5F`), white data surfaces, muted operational teal accents (`#0F766E`), restrained status pills, zero decorative charts, and crisp tables/mobile cards.

---

## 2. Authentication & Access Control

The dashboard integrates directly with the backend's `requireAdminAuth` middleware (`backend/src/collection/security.js`):

- **Unconfigured Server (`HTTP 503`):** When `HAQ_ADMIN_TOKEN` is unset on the backend, `/admin` remains locked and surfaces an explicit server-configuration notice. No simulated login bypass exists.
- **Invalid / Expired Token (`HTTP 401`):** Submitting a bad token keeps the workspace completely hidden with an `Access Denied` alert. Any `401` received during an active session clears the token immediately and returns to the sign-in gate.
- **Session Storage:** Verified bearer tokens are kept only in tab-scoped memory / `sessionStorage` (`haq:admin:token:v1`), never in `localStorage` or query parameters.

---

## 3. Dashboard Sections

1. **Overview (`OverviewSection.tsx`):**
   - Displays live backend counts only: Registered Sources (`total_sources`, `active_sources`), Discovered Documents (`total_documents`, `total_historical_versions`), Processed Documents, Documents Awaiting Review, Failed Ingestion Jobs, Outdated/Possible Amendments, Last Successful Synchronization, PostgreSQL Sync Errors, Jurisdiction Snapshot, and Recent Content/Version Changes.
   - Includes `ConfirmDialog`-gated **Run Due Source Monitor** (`POST /api/v1/admin/collection/monitor/run`).
2. **Source Registry & Source Details (`SourcesSection.tsx`):**
   - Searchable, paginated directory displaying all 20 source metadata fields across desktop tables and mobile cards.
   - Supports **Add Source**, **Edit Metadata**, **Activate / Deactivate** (`ConfirmDialog`), **Trigger Manual Sync** (`ConfirmDialog`), and **Source Details** (original URL, issuing authority, update schedule, last check/sync, terms & restrictions, associated documents, source job history, recent changes, and `last_known_failure`).
3. **Document Library & Document Details (`DocumentsSection.tsx`):**
   - Filters across **Central Government**, **State**, **District**, **Department**, **Subject**, **Document Type**, **Processing Status**, and **Verification Status**, plus search and pagination.
   - **Document Details Modal** separates the **Original Official Source Reference** (official URL, issuing authority, dates, SHA-256 hash) from **Extracted Text (Machine-Parsed Output)**, shows quality/processing warnings, and loads preserved **Historical Document Versions** (`GET /documents/:documentId/versions`).
4. **Ingestion Monitor (`JobsSection.tsx`):**
   - Displays Job ID, Source, Trigger Type, Start/Completion timestamps, Status (`Succeeded`, `Completed (No Change)`, `Partial Success`, `Failed`), Retrieved/Succeeded/Failed/Duplicate counts, and Error Summary.
   - Supports **Inspect Job**, **Retry Failed Job** (`ConfirmDialog` -> `POST /jobs/:jobId/retry`), **Trigger Manual Ingestion** (`ConfirmDialog` -> `POST /ingest/:sourceId`), and **Run Due Monitor**.
5. **Knowledge Coverage (`CoverageSection.tsx`):**
   - Covers **Central Government**, all **28 States**, all **8 Union Territories** (`INDIA_JURISDICTIONS`), plus **District-level** sources (`IN-UP-LKO`, etc.).
   - Distinguishes `No sources registered`, `Sources registered`, `Documents ingested`, `Documents processed`, `Sources awaiting verification`, and `Coverage not assessed`, while explicitly prohibiting misleading `100%` legal coverage claims.
6. **Admin Settings (`SettingsSection.tsx`):**
   - Surfaces real token auth status, runtime `GET /api/v1/health` operational metadata (`ai_mode`, `rag_store`, `db_errors_count`, public chat privacy guarantee), active SSRF/robots/allowlist guardrails, and **Sign Out**.
