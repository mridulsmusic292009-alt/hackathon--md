# HAQ 2.0 — Part 6A Knowledge Update & Maintenance

**Module:** `backend/src/expansion/knowledgeMaintenance.js` (`KnowledgeMaintenanceEngine`)  
**Protected Endpoints (`HAQ_ADMIN_TOKEN`):** `GET /api/v1/expansion/maintenance`, `POST /api/v1/expansion/maintenance/review/:reviewId`

---

## 1. Auditable Change & Re-Verification Workflow

Connects to Part 2 `CollectionStorage` to manage continuous legal maintenance:
1. **Scheduled Checks & Availability Monitoring:** Tracks `total_monitored_sources`, `active_sources`, `unavailable_sources` (`active: false` on HTTP 404/410), and `failed_ingestion_alerts`.
2. **Version Comparison (`compareDocumentVersions`):** Compares archived historical text against the latest version via `computeDiffSummary()` while explicitly keeping `publication_date`, `effective_date`, and `retrieved_at` separate.
3. **Human Review Queue (`enqueueForReview`, `submitReverification`):** Any changed document enters `reviewQueue` (`pending_review`). Reviewers submit `confirmed_current`, `superseded`, `needs_correction`, or `rejected` decisions, writing immutable audit records into `update_history[]`.

---

## 2. Legal Safeguards

Every version comparison explicitly enforces:
- `changed_webpage_not_auto_law_change: true`
- `newly_published_not_auto_superseding: true`
- `legal_applicability_requires_verification: true`
