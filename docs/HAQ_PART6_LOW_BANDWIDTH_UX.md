# HAQ 2.0 Part 6B — Low-Bandwidth, Caching & Resilience UX

## Objective
Ensure Haq remains usable on slower connections, budget smartphones, and intermittent mobile networks across India without risking stale private data or silently discarding user input.

## What Was Implemented
1. **Bounded In-Memory Public Cache (`frontend/src/api/client.ts`)**:
   - Added a `5`-minute in-memory TTL cache (`PUBLIC_CACHE_TTL_MS = 300000`, `publicStaticCache`) strictly scoped to public, non-personalized metadata endpoints aligned with Part 6A `public, max-age=300` HTTP cache headers:
     - `/api/v1/expansion/coverage`
     - `/api/v1/expansion/jurisdictions`
     - `/api/v1/expansion/languages`
     - `/api/v1/expansion/voice-capabilities`
   - Never caches citizen queries (`/api/v1/guide`), drafts, cases, checklists, or private citizen state.

2. **Pagination & Lean Tab Splitting (`frontend/src/components/SourcesView.tsx`, `frontend/src/components/CoverageView.tsx`, `frontend/vite.config.ts`)**:
   - `SourcesView.tsx` paginates large official source registries (`PAGE_SIZE = 12`) with `Previous`, `Next`, and optional `Show all` controls, while sorting superseded/repealed statutes first when `Include Historical Laws` is active.
   - `CoverageView.tsx` consumes paginated backend jurisdictions (`fetchExpansionJurisdictions({ page, page_size: 10, compact: true })`) rather than loading bloated full payloads upfront.
   - `vite.config.ts` splits `react-vendor`, `icons-vendor`, `DraftModal`, and `AdminApp` into separate chunks, while keeping primary citizen tabs (`CasesView`, `ChecklistView`, `DirectoryView`, `SourcesView`, `SettingsView`) synchronous so tab switches never show loading spinners unnecessarily.

3. **Network Failure Preservation & Retry (`frontend/src/App.tsx`, `frontend/src/components/IntakeBar.tsx`, `frontend/src/components/ui`)**:
   - Preserves the citizen's typed message, location, district, local authority tier, and guided intake context across transient `/api/v1/guide` errors and gateway `500` responses.
   - Displays a clear recovery card with a single-click `Retry` action and honest offline banner (`isOffline`) when `navigator.onLine === false`.

## Verification
- Production build (`npm run build:frontend`): Clean `tsc -b && vite build` generating Service Worker precache (`11 entries`).
- Automated E2E (`tests/e2e/specs/part6b-expansion-readiness.e2e.mjs` Tests 3 & 4): Verified Sources pagination (`12/page` + `Show all`), compact jurisdiction pagination, and form preservation + recovery on simulated `500` gateway failure and `Retry`.
