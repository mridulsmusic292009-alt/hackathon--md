# HAQ 2.0 — Part 3A External Research Architecture & Safeguards

**Module:** `backend/src/retrieval/externalResearch.js`  
**Orchestrator Hook:** `orchestrateKnowledgeRetrieval()` (`backend/src/orchestration/universalOrchestrator.js`)  
**API Endpoint:** `POST /api/v1/retrieval/research`

---

## 1. Purpose & Trigger Conditions

External research runs **only** when indexed knowledge is insufficient:
- Query requires current/live updates (`needs_current_information` or references to latest circulars/rates/dates).
- Applicable jurisdiction lacks verified local collection coverage (`!applicable_jurisdiction.verified`).
- Caller explicitly requests external research (`allow_external: true`).

---

## 2. Explicit Provider Status Contract

`createExternalResearchProvider().research()` never invents results or silently substitutes Gemini internal memory. It returns explicit status telemetry:

- **`live_search_ok`:** Configured real `searchAdapter` or live Gemini Google Search tool (`discoverOfficialSourcesWithSearch`) executed successfully.
- **`live_search_disabled`:** `HAQ_DISABLE_LIVE_AI=true` with no custom search adapter configured.
- **`provider_unavailable`:** No search provider or Gemini API key configured.
- **`provider_error`:** Live provider threw an exception or timed out; failure is recorded cleanly in `warnings` and `metrics.failed_requests` without crashing citizen workflows.

---

## 3. Security, Privacy, Robots & Cost Controls

- **PII Redaction:** Every outgoing query passes through `redactPII()` before reaching external providers.
- **SSRF & Domain Filtering:** Every candidate URL must pass `validateSafeSourceUrl()` (rejects non-HTTPS, credentials, localhost, RFC1918 private IPs, cloud metadata `169.254.169.254`, and non-official domains in production).
- **`robots.txt` Compliance:** Checks `checkRobotsTxtPermission()` when `fetchImpl` is enabled for non-test targets.
- **Bounded Concurrency & Timeouts:** Worker pool limits concurrent checks (`maxConcurrency = 3`), enforces `AbortController` timeouts (`timeoutMs = 8000`), caps retries (`maxRetries = 1` — zero infinite retry loops), and tracks `metrics` (`requests_made`, `rejected_non_official`, `failed_requests`, `estimated_cost_usd`).
- **Prompt Injection Defense:** Discovered titles and summaries pass through `sanitizeRetrievedText()`.
- **Mandatory Unverified Marking:** All externally discovered items receive `verification_status: 'discovered_unverified'`, `is_newly_discovered: true`, `authority_class`, `publication_date`, and `retrieval_date`.
