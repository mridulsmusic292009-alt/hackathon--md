# Haq (हक़) — REST API Reference (`/api/v1`)

All endpoints return JSON and treat citizen chat interactions as stateless (no conversation database persistence; malformed JSON request bodies return HTTP `400`).

## `GET /api/v1/health`
Returns service readiness, AI mode (`gemini_live` | `local_fallback`), RAG backend (`pgvector` | `local_json`), verified jurisdictions, dataset counts (`domains_count`, `sources_count`, `directory_count`), privacy flags, and aggregate token counters (no secrets, no user text).

## `GET /api/v1/domains`
Returns the extensible `domains` registry (Domains A–J) and `states` registry (`IN-CENTRAL`, `IN-UP`, `IN-UP-LKO`).

## `GET /api/v1/sources`
Official Source Explorer endpoint backed by the verified knowledge base.
- Query params:
  - `q`: keyword search across ID, title, section reference, issuing authority, summary text, and colloquial keywords
  - `jurisdiction`: `central` | `uttar_pradesh` | exact jurisdiction code
  - `doc_type`: `legislation` | `scheme` | `portal` | `notification` | raw `doc_type`
  - `domain`: domain code (e.g. `schemes_benefits`, `employment_labour`)
- Each returned source includes `source_category`, `days_since_verified`, and `verification_warning` (flags records >180 days old, non-verified review status, or superseded/repealed statutes).

## `POST /api/v1/checklist`
Returns an issue-specific document preparation checklist (no file uploads).
- Body:
  ```json
  {
    "domains": ["employment_labour"],
    "sub_issues": ["unpaid_salary"],
    "language": "en"
  }
  ```
- Each item includes `id`, `label`, `why_needed`, `requirement_level` (`"source_specified"` | `"commonly_useful"`), `where_to_get`, and `source_ids[]`.

## `GET /api/v1/directory`
Searchable smart government service directory.
- Query params:
  - `q`: keyword search across English/Hindi names, descriptions, phone numbers, URLs, `source_name`, and `jurisdiction_code`
  - `state`: `uttar_pradesh` | `up` | `central` | state code
  - `domain`: domain code (e.g. `employment_labour`, `consumer_finance`, `family_safety`)
  - `category`: `emergency` | `women_support` | `child_support` | `elder_support` | `legal_aid` | `consumer` | `grievance` | `police` | `pension` | `labour` | `cybercrime` | `finance` | `land` | `education` | `health` | `utilities` | `certificates`
  - `level`: `national` | `state` | `district`
  - `emergency`: `true` to return emergency contacts only
- Each contact includes derived `service_type` (`"helpline"` | `"portal"` | `"office"` | `"info"`).

## `POST /api/v1/guide`
Stateless citizen problem analysis and grounded workflow generation.
- Body:
  ```json
  {
    "message": "My employer has not paid me for 3 months and threatened to fire me",
    "language": "en",
    "jurisdiction_hint": { "state": "uttar_pradesh", "district": "Lucknow" },
    "session_context": [{ "role": "user", "text": "..." }],
    "action_intent": "new",
    "response_mode": "detailed",
    "intake_context": {
      "started_when": "3 months ago",
      "department_or_party": "ABC Company",
      "already_applied": "no",
      "written_response": "no"
    },
    "previous_plan_summary": "",
    "bypass_emergency_card": false
  }
  ```
- `action_intent`: `"new" | "explain_step" | "simpler" | "summarize" | "correct" | "add_detail" | "translate"`
- `response_mode`: `"simple" | "detailed" | "quick_action"`
- Returns one of:
  - `status: "emergency"` (verified static emergency contacts matched to jurisdiction, zero AI delay)
  - `status: "needs_clarification"` (single targeted question when route materially depends on missing info)
  - `status: "guidance_ready" | "unverified_jurisdiction" | "insufficient_sources"` (structured guidance including `response_mode`, `detected_issues`, `safety_strip`, `safety_alert`, `verification_summary` with rule-based badges and `epistemic_breakdown`, `document_checklist`, `uncertainty_notes`, `rights_and_options`, `workflow_steps`, `contacts`, `draft_capability`, `sources`, `limitations`, plus optional additive Part 1A fields `query_understanding`, `orchestration_decision`, `evidence_references`, `retrieved_passages`, `superseded_notices`, and `discovered_sources`)

## `POST /api/v1/draft`
Generates an editable, placeholder-marked citizen draft (`is_draft_only: true`). Never auto-submits.
- `draft_type`: `up_pension_grievance` | `central_cpgrams_grievance` | `up_rti_status` | `central_rti_status` | `consumer_complaint_nch` | `police_complaint_draft` | `labour_unpaid_wages_complaint` | `scholarship_delay_application` | `departmental_representation` | `bank_upi_fraud_dispute`
- `details` accepts optional `applicantName`, `address`, `phone`, `referenceNumber`, `durationOrDate`, `problemDetails`, `sellerName`, `employerName`, `departmentName`, `amount`.
- Response includes `fields_to_confirm[]`, `submission_instructions`, `official_portal_url`, `source_ids[]`, and `content`.

---

## Universal Knowledge Engine Endpoints (`/api/v1/knowledge/*`)

- `GET /api/v1/knowledge/sources` — Query the full Universal Source Registry (`?include_historical=true|false`, `?include_unverified=true|false`, `?jurisdiction=`, `?government_level=`, `?subject=`, `?doc_type=`, `?active_status=`, `?q=`).
- `POST /api/v1/knowledge/sources` — Manually register an official HTTPS source (`official_url` validated against Indian government/statutory domains; stored as `ingested_unverified` until human legal review).
- `GET /api/v1/knowledge/jurisdictions` — Returns Central + 28 States + 8 Union Territories (`37` canonical codes) and 5 local institutional tiers with explicit `state_verified` flags.
- `GET /api/v1/knowledge/coverage` — Internal coverage dashboard reporting `available_sources`, `indexed_documents`, `verified_sources`, `sources_awaiting_verification`, `outdated_documents`, `failed_ingestion_jobs`, `active_conflicts`, `unsupported_jurisdictions`, `retrieval_failures`, and `last_successful_sync`.
- `POST /api/v1/knowledge/search` — Direct hybrid BM25 + semantic/trigram + authority + jurisdiction + freshness search returning ranked sources, `retrieved_passages[]`, `superseded_notices[]`, and `conflict_warnings[]`.
- `POST /api/v1/knowledge/discover` — PII-redacted external official source discovery (Gemini Google Search tool when live or official `.gov.in` gateway fallback offline), always labelled `discovered_unverified`.
- `POST /api/v1/knowledge/ingest/run` — Triggers a scheduled sync cycle (`{ "dry_run": true | false }`).
- `GET /api/v1/knowledge/ingest/status` — Returns scheduler state, registered feed count, recent job logs, and failed job count.
- `GET /api/v1/knowledge/conflicts` — Lists conflicting source details flagged for human review.

### Part 2A — Admin Knowledge Collection Endpoints (`/api/v1/admin/collection/*`)

All endpoints require `Authorization: Bearer <HAQ_ADMIN_TOKEN>` or `x-admin-token: <HAQ_ADMIN_TOKEN>` (returns HTTP `503` if `HAQ_ADMIN_TOKEN` is unset, `401` on invalid/missing token).

- `GET /api/v1/admin/collection/sources` — List registered collection sources (optional `?jurisdiction_code=` and `?active_only=true`).
- `POST /api/v1/admin/collection/sources` — Register/validate a new collection source (`CollectionSourceSchema` + SSRF/URL + jurisdiction validation, HTTP `201` on success, `400` on invalid/SSRF URL).
- `GET /api/v1/admin/collection/documents` — List collected documents (optional `?source_id=`, `?jurisdiction_code=`).
- `GET /api/v1/admin/collection/documents/:documentId/versions` — Return permanent archived historical versions for a document.
- `POST /api/v1/admin/collection/ingest/:sourceId` — Run on-demand 12-step ingestion with retry/backoff (`200` on pass, `422` on quality/fetch/OCR failure).
- `POST /api/v1/admin/collection/monitor/run` — Trigger scheduled monitoring across all due active sources.
- `POST /api/v1/admin/collection/jobs/:jobId/retry` — Retry a recorded ingestion job (`200`, `422`, or `404`).
- `GET /api/v1/admin/collection/jobs` — Return ingestion job history.
- `GET /api/v1/admin/collection/coverage` — Return source/document/version/job/jurisdiction coverage metrics.

### Part 3A — Advanced Retrieval & Research Endpoints (`/api/v1/retrieval/*`)

- `POST /api/v1/retrieval/search` — Hybrid semantic + exact keyword search with metadata filtering (`jurisdiction_codes`, `state`, `district`, `government_level`, `issuing_authority`, `department`, `doc_type`, `publication_date_from/to`, `effective_date_from/to`, `active_status`, `include_historical`, `include_unverified`, `authority_class`, `strict_jurisdiction`), LRU/TTL cache, pagination (`page`, `page_size`), 16-field `evidence[]`, `validation`, `contradiction_report`, and `sanitization_warnings`.
- `POST /api/v1/retrieval/research` — Planned multi-source sub-query decomposition (`retrieval_plan`) + hybrid passage retrieval + optional external research (`allow_external: true`) with explicit `provider_status` (`live_search_ok`, `live_search_disabled`, `provider_unavailable`, `provider_error`).
- `GET /api/v1/retrieval/evaluate` — Executes the deterministic 12-query `RetrievalEvaluator` suite and returns `recall_at_k`, `precision_at_k`, `mrr`, `jurisdiction_accuracy`, `mean_authority_score`, `mean_freshness_score`, `citation_correctness`, `unsupported_claim_rate`, `retrieval_failure_rate`, and per-case results.

### Part 4A — Reliable Answer & Decision Engine Endpoints (`/api/v1/decision/*` & enriched `/api/v1/guide`)

- `POST /api/v1/decision/analyze` — Accepts the same validated payload as `POST /api/v1/guide` and runs the full Part 1–4 pipeline (PII redaction, deterministic safety router, situation analysis, 9-tier jurisdiction applicability evaluation, 6-tier evidence-to-claim reasoning, 8-part generic decision plan, credential-safe clarification engine, 5-outcome qualitative reliability assessment without `%` scores, and post-LLM safety/role guard).
- `POST /api/v1/guide` now optionally attaches `situation_analysis`, `jurisdiction_applicability`, `evidence_reasoning`, `decision_plan`, `clarification_plan`, and `reliability_assessment` alongside all backward-compatible fields.

### Part 5A — Citizen Action Centre Endpoints (`/api/v1/action-centre/*`)

- **Public / Stateless Helpers:**
  - `POST /api/v1/action-centre/schemes/assist` — Scheme discovery & conservative eligibility assessment (`potentially_eligible`, `additional_information_required`, `not_enough_evidence_to_determine`, `apparently_not_eligible`; `guarantees_approval: false`).
  - `GET /api/v1/action-centre/authorities` — Categorized verified Central & UP authority discovery (optional `?state=`, `?q=`, `?category=`, `?domain=`, `?level=`, `?language=`).
  - `POST /api/v1/action-centre/drafts/prepare` — Editable placeholder-marked draft preparation (`is_draft_only: true`, `submitted_externally: false`, `is_legal_advice: false`, resolved `sources[]`), optionally linking a draft reference to an owned case.
- **Owner-Isolated Private Endpoints (requires `x-citizen-token` or `Bearer` token >= 16 chars):**
  - `GET/POST /api/v1/action-centre/cases`, `GET/PATCH/DELETE /api/v1/action-centre/cases/:caseId`
  - `POST /api/v1/action-centre/cases/:caseId/action-plan`, `PATCH /api/v1/action-centre/cases/:caseId/action-plan/:stepId`
  - `POST /api/v1/action-centre/cases/:caseId/documents`, `PATCH /api/v1/action-centre/cases/:caseId/documents/:docId`, `GET /api/v1/action-centre/cases/:caseId/documents/missing`
  - `POST/GET /api/v1/action-centre/cases/:caseId/reminders`, `DELETE /api/v1/action-centre/cases/:caseId/reminders/:reminderId` (official deadlines require `source_id`).

### Part 6A — All-India Expansion, Multilingual, Voice & Readiness Endpoints (`/api/v1/expansion/*`)

- `GET /api/v1/expansion/jurisdictions` — Public cacheable (`public, max-age=300`) list of all 37 canonical Indian jurisdictions with optional `?page=&page_size=&compact=true` low-bandwidth mode.
- `GET /api/v1/expansion/coverage` — Honest All-India coverage report across all 8 `STATE_COVERAGE_STATUSES` (`pan_india_fully_verified: false`).
- `GET /api/v1/expansion/languages` — Supported Indian languages (`full_verified` vs `retrieval_assisted`) and per-language benchmark evaluation.
- `GET /api/v1/expansion/voice/capabilities` & `POST /api/v1/expansion/voice/transcribe` — Modular speech adapter discovery & transcription (`no-store`, `voice_recording_stored: false`, automatic `typed_input` fallback).
- `GET /api/v1/expansion/evaluate` — Executes the 24-scenario integrated system evaluation and returns latency/memory metrics.
- `POST /api/v1/expansion/states`, `GET /api/v1/expansion/maintenance`, `POST /api/v1/expansion/maintenance/review/:reviewId` — Admin-protected (`HAQ_ADMIN_TOKEN`) state package onboarding (`awaiting_verification`) and auditable knowledge re-verification queue.
- `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/google/start`, `GET /api/v1/auth/google/callback` — Web Google OAuth session status, sign-out, and OAuth 2.0 popup/redirect endpoints backed by signed `HttpOnly` `haq_session` cookies (Cloudflare Worker & Express).
