# HAQ 2.0 — Part 6A All-India Jurisdiction Architecture

**Module:** `backend/src/expansion/indiaJurisdictions.js`  
**Registry Data:** `legal-knowledge/registry/jurisdictions_india.json`  
**Endpoints:** `GET /api/v1/expansion/jurisdictions`, `POST /api/v1/expansion/states`

---

## 1. Hierarchical Identifiers & Authority Tiers

Canonical identifiers encode State/UT, optional District, and optional institutional tier:
- Format: `<JURISDICTION_CODE>[:<local_tier>]` (e.g., `IN-CENTRAL`, `IN-UP`, `IN-UP-LKO`, `IN-MH-PUN:municipal`).
- `LOCAL_AUTHORITY_TIERS`: `district`, `municipal`, `panchayat`, `state_department`, `public_authority`, `court_tribunal`.

`resolveOverlappingJurisdictions()` resolves any specific identifier down its applicability chain (e.g. `IN-MH-PUN:municipal` -> `IN-MH-PUN` -> `IN-MH` -> `IN-CENTRAL`) so Central statutes always complement verified state/district rules without conflating local portals.

---

## 2. Pluggable State Expansion & Non-Auto-Verification

- `StateExpansionRegistry.registerStateProvider(code, provider)` registers state-specific `KnowledgeProvider` modules cleanly without touching orchestrator core code.
- `StateExpansionRegistry.registerStatePackage(pkg)` accepts Zod-validated state packages covering official sources, departments, schemes, legislation, portals, grievance procedures, district authorities, and local guidance, strictly setting `verification_status: 'awaiting_verification'`.
