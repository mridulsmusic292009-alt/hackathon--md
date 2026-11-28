# HAQ 2.0 — Part 2A Document Versioning & Storage Architecture

**Module:** `backend/src/collection/storage.js`  
**Database Schema:** `legal-knowledge/db/schema.sql` (`collection_sources`, `collection_documents`, `collection_document_versions`, `collection_ingestion_jobs`)

---

## 1. Document Schema (`CollectionDocumentSchema` — 19 Required Fields + Metadata)

| Field | Role |
|---|---|
| `document_id` | Deterministic ID derived from `source_id` and `original_url` (`DOC-<sourceId>-<sha1>`) |
| `source_id` | Foreign key to `CollectionSourceSchema` |
| `original_url` | Canonical source document URL |
| `document_title` | Extracted or fallback title |
| `issuing_authority` | Inherited issuing authority |
| `document_type` | `act`, `rule`, `notification`, `portal_guide`, etc. |
| `publication_date` | Extracted ISO date (`YYYY-MM-DD`) or `null` |
| `effective_date` | Extracted effective date or `null` |
| `expiry_date` | Optional expiry date or `null` |
| `retrieved_at` | UTC ISO timestamp of download |
| `last_modified_at` | Upstream `Last-Modified` header timestamp or `null` |
| `document_version` | Integer version (`1`, `2`, ...) |
| `content_hash` | SHA-256 fingerprint of normalized extracted text |
| `language` | Detected language code (`en`, `hi`, `hi_en`, etc.) |
| `jurisdiction_code` | Validated jurisdiction (`IN-CENTRAL`, `IN-UP`, `IN-UP-LKO`, etc.) |
| `subject_tags` | Topic/subject array |
| `extraction_status` | `extracted`, `ocr_extracted`, `ocr_failed`, `access_restricted` |
| `supersession_status` | `current`, `possible_amendment`, `superseded` |
| `verification_status` | `awaiting_review`, `reviewed`, `official_source_confirmed` |

Additional stored fields include `lifecycle_status`, `reliability_class`, `document_stage`, `content_text`, `quality_report`, and Part 1-compatible `index_ready_source` (`buildKnowledgeSourceContract()`).

---

## 2. Duplicate Detection & Change Versioning

`CollectionStorage.saveVersionedDocument()` handles three deterministic outcomes:

1. **First Ingestion (`created`):** Assigns `document_version: 1`, sets `verification_status: 'awaiting_review'`, `lifecycle_status: 'indexed_ready'`, builds `index_ready_source`, and inserts into `collection_documents`.
2. **Identical Content (`duplicate_skipped`):** When an existing document matches both `(source_id, original_url)` and `content_hash`, no new version is created and historical state remains untouched.
3. **Modified Content (`new_version_created`):**
   - Permanently snapshots the previous version into `documentVersions` (`collection_document_versions`) with `version_id`, `content_hash`, `content_text`, `retrieved_at`, `verification_status`, `archived_at`, and `supersession_status: 'superseded'`.
   - Computes segment diff via `computeDiffSummary()` (`+{added} / -{removed} segment(s) changed`).
   - Increments `document_version` (`existing.document_version + 1`), sets `supersession_status: 'possible_amendment'`, and records an entry in `sourceChangeHistory` with `possible_legal_change_flagged: true`.

---

## 3. Legal Safety Non-Auto-Verification Rule

Even when a trusted official source updates content, `saveVersionedDocument()` **never** automatically marks a newly ingested or changed document as legally verified (`official_source_confirmed`). Both initial ingestions and new versions default to `verification_status: 'awaiting_review'`, and `index_ready_source.verification_status` is set to `'ingested_unverified'` until human/reviewer sign-off.

---

## 4. Storage Resilience (PostgreSQL + Local Snapshot)

`CollectionStorage` supports optional PostgreSQL persistence (`pgPool`) and optional local JSON state snapshots (`persistDir/collection_state.json`). Every PostgreSQL write passes through `_syncPg()`, which catches connection/query failures (e.g., offline DB), appends structured diagnostics to `storage.dbErrors`, and keeps in-memory + disk state operational without crashing ingestion workers.
