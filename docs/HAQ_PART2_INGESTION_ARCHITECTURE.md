# HAQ 2.0 — Part 2A Ingestion Architecture

**Modules:** `backend/src/collection/pipeline.js`, `backend/src/collection/extractors.js`, `backend/src/collection/security.js`, `backend/src/collection/quality.js`

---

## 1. End-to-End Ingestion Pipeline (`ingestFromSource`)

`ingestFromSource()` executes a 12-step idempotent pipeline for each registered source:

1. **Source Lookup:** Verify `source_id` exists in `CollectionStorage`; otherwise record a `failed` job (`collection_ingestion_jobs`).
2. **URL & SSRF Validation:** `validateSafeSourceUrl()` enforces HTTPS (except explicit test overrides), blocks embedded credentials, rejects private/loopback/link-local/metadata IPs (`isPrivateIpAddress()`), and validates DNS resolution and official-domain rules.
3. **`robots.txt` Compliance:** `checkRobotsTxtPermission()` verifies crawling permission before fetching.
4. **Safe Bounded Download:** `safeFetchResource()` uses `redirect: 'manual'`, re-validates redirect targets (`<= 3` hops), enforces `config.collectionFetchTimeoutMs` (10s default), caps payload bytes via `config.collectionMaxBytes` (5 MB default), and rejects dangerous MIME prefixes (executables, scripts, MSI).
5. **Unavailable Handling:** HTTP `404` or `410` marks `source.active = false`, records `last_known_failure`, and logs the failed job cleanly.
6. **Format Detection:** `detectFormat()` resolves `html`, `pdf`, `text`, `json`, `csv`, `xml`, `api`, or `dataset` from `format_hint`, HTTP `Content-Type`, `%PDF-` magic header, or URL suffix.
7. **Anti-Bot & Extraction (`extractContent`):** Rejects CAPTCHA/anti-bot gates without bypassing (`access_restricted`); extracts clean body/title/date metadata across all 8 formats.
8. **Scanned PDF & OCR Gate:** PDFs with text streams extract directly; scanned/image-only PDFs invoke the pluggable `ocrAdapter` when provided and fail explicitly with `ocr_failed` if missing or unsuccessful.
9. **Jurisdiction & Hash Generation:** `classifyJurisdictionFromSource()` and `computeContentHash()` normalize jurisdiction tags and SHA-256 content fingerprints.
10. **Quality Checks (`runDocumentQualityChecks`):** Validates required metadata, ISO dates, URL protocol, non-empty extraction (>= 20 chars), format support, OCR status, jurisdiction validity, duplicates, conflicting versions, and staleness/expiry.
11. **Versioned Persistence:** `storage.saveVersionedDocument()` creates v1 (`indexed_ready`), skips identical hashes (`duplicate_skipped`), or archives the old version and bumps `document_version` (`awaiting_review`).
12. **Job Audit & Monitoring Update:** Updates `last_checked_at`, `last_successful_sync_at`, and appends structured job telemetry (`completed`, `completed_no_change`, or `failed`).

---

## 2. Multi-Format Extractors (`extractors.js`)

`SUPPORTED_FORMATS` covers `html`, `pdf`, `text`, `json`, `csv`, `xml`, `api`, and `dataset`. Each extractor outputs `{ ok, format, extraction_status, text, metadata, error }`, preserving `publication_date`, `effective_date`, `document_title`, and detected `language` (`detectScriptAndLanguage`).

---

## 3. Automated Source Monitoring & Retry (`SourceMonitor`)

`SourceMonitor` manages scheduled updates (`hourly`, `daily`, `weekly`, `monthly`, `manual`):

- `isSourceDue(source, nowMs)` skips inactive/manual sources and compares `last_checked_at` against frequency intervals.
- `ingestWithRetry()` retries transient errors (`HTTP >= 500`, `network_error:*`, `fetch_timeout`) with exponential backoff (`baseBackoffMs * 2^(attempt-1)` up to `maxRetries`). Non-transient failures (`404`, `410`, SSRF, `quality_failed`) stop immediately.
- `runScheduledMonitoring()` scans due active sources and aggregates `checked_count`, `succeeded_count`, and `failed_count`.
- `retryFailedJob(jobId)` and `reprocessSource(sourceId)` expose safe operator recovery via `/api/v1/admin/collection/jobs/:jobId/retry` and `/api/v1/admin/collection/ingest/:sourceId`.

---

## 4. Security Controls & Admin Authentication (`security.js`)

- **Admin Auth (`requireAdminAuth`):** Protects every `/api/v1/admin/collection/*` route using constant-time comparison (`crypto.timingSafeEqual`) against `HAQ_ADMIN_TOKEN` via `Authorization: Bearer <token>` or `x-admin-token`. Returns `503` if `HAQ_ADMIN_TOKEN` is unset and `401` on missing/invalid tokens.
- **SSRF & DNS Protection:** Blocks IPv4 private/CGNAT/loopback/link-local/multicast (`0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, etc.), IPv6 `::1`/ULA/link-local, IPv4-mapped IPv6 (`::ffff:...`), and cloud metadata hosts.

---

## 5. Quality Checks & Document Lifecycle (`quality.js`)

- **`DOCUMENT_LIFECYCLE_STATUSES` (9):** `discovered`, `retrieved`, `processed`, `indexed_ready`, `official_source_confirmed`, `awaiting_review`, `reviewed`, `superseded`, `unavailable`.
- **11 Quality Checks in `runDocumentQualityChecks()`:**
  - Blocking `issues`: `invalid_document`, `empty_extraction`, `missing_metadata`, `invalid_publication_date` (plus `invalid_effective_date` / `invalid_expiry_date`), `unsupported_format`, `broken_url`, `ocr_failed`, `incorrect_jurisdiction`.
  - Non-blocking `warnings`: `duplicate_document`, `conflicting_version`, `potentially_outdated`.
