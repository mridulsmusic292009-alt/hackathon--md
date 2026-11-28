# HAQ 2.0 — Part 2A Source Registry Specification

**Module:** `backend/src/collection/sourceRegistry.js`  
**Storage Integration:** `CollectionStorage` (`backend/src/collection/storage.js`) and `collection_sources` (`legal-knowledge/db/schema.sql`)  
**Admin Endpoint:** `GET /api/v1/admin/collection/sources`, `POST /api/v1/admin/collection/sources`

---

## 1. Source Schema (`CollectionSourceSchema`)

Every registered knowledge source is validated via Zod (`CollectionSourceSchema`) with 20 core metadata fields (plus optional `format_hint` and `document_stage`):

| Field | Type / Enum | Description |
|---|---|---|
| `source_id` | string (3–80 chars) | Unique source identifier (e.g. `COL-UP-LKO-NIC`) |
| `source_name` | string (3–240 chars) | Official portal or publication name |
| `official_url` | URL string | Verified URL validated against SSRF & official domain policy |
| `issuing_authority` | string (2–200 chars) | Constitutional/statutory body, ministry, department, or authority |
| `government_level` | enum | `central`, `state`, `ut`, `district`, `municipal`, `panchayat`, `court_tribunal`, `public_authority` |
| `country` | string (default `IN`) | ISO country code |
| `state` | string \| null | State / UT name when sub-national |
| `district` | string \| null | District name when district/local |
| `jurisdiction_code` | string (default `IN-CENTRAL`) | Standardized code (`IN-CENTRAL`, `IN-UP`, `IN-UP-LKO`, etc.) |
| `department` | string | Responsible ministry/department (default `General Public Authority`) |
| `subject` | string | Primary legal/public-service domain |
| `source_type` | enum (`SOURCE_TYPES`) | 8 supported official source categories |
| `access_method` | enum (`ACCESS_METHODS`) | 6 supported acquisition mechanisms |
| `update_frequency` | enum (`UPDATE_FREQUENCIES`) | `hourly`, `daily`, `weekly`, `monthly`, `manual` |
| `last_checked_at` | ISO string \| null | Timestamp of latest monitoring attempt |
| `last_successful_sync_at` | ISO string \| null | Timestamp of latest passing ingestion |
| `reliability_class` | enum (`SOURCE_RELIABILITY_CLASSES`) | 6-tier source authority & trust classification |
| `document_stage` | enum (`DOCUMENT_STAGES`) | Legal maturity distinction (`enacted_final`, `draft_or_proposed`, `operational_guideline`, `announcement_only`, `historical_superseded`) |
| `verification_status` | enum (`SOURCE_VERIFICATION_STATUSES`) | `official_source_confirmed`, `awaiting_review`, `reviewed`, `unverified` |
| `active` | boolean (default `true`) | Deactivated automatically on permanent HTTP `404`/`410` |
| `terms_and_restrictions` | string | Access/rate-limit/robots policy note |
| `last_known_failure` | string \| null | Most recent fetch, extraction, security, or quality failure reason |
| `format_hint` | optional enum | `html`, `pdf`, `text`, `json`, `csv`, `xml`, `api`, `dataset` |

---

## 2. Source Types & Access Methods

- **`SOURCE_TYPES` (8):** `official_website`, `official_api`, `document_repository`, `gazette`, `pdf_document`, `structured_dataset`, `circular_repository`, `public_service_portal`.
- **`ACCESS_METHODS` (6):** `html_page`, `rest_api`, `pdf_download`, `structured_feed`, `dataset_import`, `manual_upload`.

This avoids assuming every Indian government source exposes a REST API.

---

## 3. Source Authority, Trust & Stage Distinction (`SOURCE_RELIABILITY_CLASSES` & `DOCUMENT_STAGES`)

`classifySourceAuthority()` separates legal weight from raw hosting domain:

1. `primary_official_legal` — Enacted statutes, rules, notifications, constitution, or judgments from `gazette` / `document_repository` (`document_stage: enacted_final`).
2. `official_government_explanatory` — Official ministerial FAQs, draft/proposed notifications, or non-final explanatory pages.
3. `official_service_procedural` — `public_service_portal` and `official_api` portals describing forms, grievance steps, and portals.
4. `authoritative_institutional` — `structured_dataset` and `circular_repository` institutional feeds.
5. `secondary_explanatory` — Secondary explanatory sources.
6. `unverified_or_unsupported` — Sources failing official-domain verification or unconfirmed third-party material.

`DOCUMENT_STAGES` explicitly distinguishes `enacted_final`, `draft_or_proposed`, `operational_guideline`, `announcement_only`, and `historical_superseded`.

---

## 4. Jurisdiction Classification & Seed Priority

`classifyJurisdictionFromSource()` resolves sources against `getAllIndiaJurisdictions()` (all 28 Indian States + 8 UTs + `IN-CENTRAL` + district extensions such as `IN-UP-LKO`). Unrecognized state names or invalid `jurisdiction_code` values return `valid: false` and are rejected on admin registration (`POST /api/v1/admin/collection/sources` returns HTTP `400`).

`buildSeedCollectionSources()` imports all registered Part 1 feeds via `loadRegisteredFeeds()` and adds `COL-UP-LKO-NIC` (`https://lucknow.nic.in/`, `IN-UP-LKO`), prioritizing Central -> Uttar Pradesh -> Lucknow while keeping all Indian jurisdictions supported.
