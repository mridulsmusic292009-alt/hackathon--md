# Haq (हक़) — Source Ingestion & Continuous Update Strategy

**Last Updated:** 2026-11-28  
**Modules:** `backend/src/knowledge/ingestion.js`, `backend/src/knowledge/registry.js`, `backend/scripts/sync-knowledge.js`, `legal-knowledge/ingestion/feeds.json`

---

## 1. Priority Tiers for Public-Information Sources

| Tier | Scope | Target Repositories & Portals |
|---|---|---|
| **Priority A — Legislation & Gazette** | Central & State Acts, Rules, Amendments, Notifications | India Code (`indiacode.nic.in`), e-Gazette (`egazette.gov.in`), Ministry notifications, BNS/BNSS/BSA 2023 statutory texts, courts/tribunals (`services.ecourts.gov.in`). |
| **Priority B — Citizen Services & Schemes** | Welfare schemes, eligibility, documents, portals, tax/transport/ID | `myscheme.gov.in`, `cpgrams` (`pgportal.gov.in`), `incometax.gov.in`, `gst.gov.in`, `passportindia.gov.in`, `parivahan.gov.in`, `voters.eci.gov.in`, `uidai.gov.in`, `crsorgi.gov.in`. |
| **Priority C — Public Assistance & Protection** | Legal aid, labour, consumer, women/child/elderly, cyber, disability | NALSA (`15100` / `nalsa.gov.in`), Tele-Law (`tele-law.in`), Consumer Helpline (`1915`), `e-jagriti.gov.in`, `samadhan.labour.gov.in`, `shebox.wcd.gov.in`, `cybercrime.gov.in` (`1930`), `telemanas.mohfw.gov.in` (`14416`). |
| **Priority D — State, District & Local Bodies** | 28 States, 8 UTs, Municipalities, Gram Panchayats | Official state `.gov.in`/`.nic.in` portals (`jurisdictions_india.json`), UP Jan Sunwai (`1076`), UP SSPY, UP Bhulekh/RCCMS, `egramswaraj.gov.in`, municipal civic portals. |

---

## 2. Multi-Connector Ingestion Design

Because Indian public portals vary widely (few expose public REST APIs), `backend/src/knowledge/ingestion.js` implements four extensible connectors:

1. **`structured_dataset` (`ingestStructuredDataset`)**: Imports validated JSON/CSV/curated packs (`sources_index.json`, `historical_sources.json`, `central.json`, `uttar_pradesh.json`) with passage chunking.
2. **`permitted_web_page` (`ingestPermittedWebPage`)**: Fetches official pages only after domain allowlist + `robots.txt` checks, strips scripts/styles, chunks passages, and computes SHA-256 content hashes.
3. **`downloadable_document` (`ingestDownloadableDocument`)**: Processes downloaded official circulars, notifications, or extracted PDF/text documents into indexed passages.
4. **`manual_registration` (`ingestManualSource` / `POST /api/v1/knowledge/sources`)**: Registers new official sources via API with Zod validation and mandatory URL verification.

---

## 3. Compliance, Terms & Anti-Bot Safeguards

- **Official Domain Allowlist (`isApprovedOfficialUrl`)**: Requires `https://` and verified Indian public domains (`*.gov.in`, `*.nic.in`, `*.ac.in`, `*.res.in`, `rbi.org.in`, `epfindia.gov.in`, `sci.gov.in`, `tele-law.in`). Non-official blogs/commercial sites are rejected.
- **`robots.txt` Respect (`checkRobotsTxtPermission`)**: Fetches and parses `/robots.txt` (1-hour origin cache) before every web fetch. Any matching `Disallow` rule logs `failed_robots` and aborts cleanly.
- **No Access-Control Bypass**: HTTP `401`, `403`, `429`, or CAPTCHA / Turnstile / anti-bot indicators (`ANTI_BOT_INDICATORS`) abort immediately as `failed_access_restricted` without retry loops or evasion.

---

## 4. Change Detection, Versioning, Supersession & Conflict Flagging

1. **SHA-256 Content Hashing**: Unchanged crawls update `last_checked_at` only (`status: 'unchanged'`). Changed content archives the previous snapshot in `version_history[]`, increments `document_version`, updates `last_updated_at`, and re-chunks `passages[]`.
2. **Supersession & Historical Retention**: If an ingested document explicitly cites supersession/repeal of an existing `SRC-*` ID (`supersedes` / `in supersession of` / `repeals`), `markSourceSuperseded()` retains the old record with `active_status: 'superseded'`, `retrieval_status: 'historical_reference_only'`, and `superseded_by_id`.
3. **Conflict Detection (`detectConflictsForRecord`)**: Scans active sources sharing `(jurisdiction_code, subject)` for mismatched official hosts or helpline numbers, recording items in `GET /api/v1/knowledge/conflicts` (`status: 'needs_review'`).
4. **Strict Verification Gate**: Any runtime-ingested, updated, or externally discovered document is assigned `verification_status: 'ingested_unverified'` or `'discovered_unverified'`. **No automated job can promote a document to `verified`.**

---

## 5. Scheduled Synchronization

- CLI runner: `npm run sync:knowledge` (supports `--dry-run`).
- HTTP trigger: `POST /api/v1/knowledge/ingest/run` (`{ "dry_run": true | false }`) and `GET /api/v1/knowledge/ingest/status`.
- Background interval helper: `startKnowledgeScheduler(intervalMs)` / `stopKnowledgeScheduler()`.
