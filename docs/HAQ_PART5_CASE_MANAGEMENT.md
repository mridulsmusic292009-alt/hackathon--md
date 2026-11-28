# HAQ 2.0 — Part 5A Case Management Specification

**Module:** `backend/src/actionCentre/caseManager.js`  
**Router:** `backend/src/routes/actionCentre.js` (`/api/v1/action-centre/cases/*`)

---

## 1. Case Data Model & Multi-Issue Organization

Citizens can create and organize multiple independent cases, each supporting multiple connected `issues[]`:
- `case_id`, `title`, `problem_summary`, `tags[]`, `issues[]` (`id`, `subject`, `title`, `notes`)
- `jurisdiction` (`level`, `state`, `district`, `jurisdiction_code`)
- `status` (`CASE_STATUSES`), `created_at`, `updated_at`
- `action_plan[]`, `document_checklist[]`, `draft_references[]`, `important_dates[]`, `source_references[]`, `user_notes[]`, `reminders[]`
- `retention_policy: 'ephemeral_session_only'`, `sensitive_uploads_stored: false`

---

## 2. Case Statuses (`CASE_STATUSES` — 9 States)

1. `not_started`
2. `understanding_the_issue`
3. `preparing_documents`
4. `ready_for_action`
5. `action_taken_by_citizen`
6. `awaiting_response`
7. `follow_up_required`
8. `resolved`
9. `closed_by_citizen`

Haq **never** automatically marks a case `resolved`; citizens retain exclusive control over status updates.

---

## 3. Owner Isolation & Storage Policy

- Every `/cases/*` endpoint enforces `requireCitizenOwner` (`x-citizen-token` or Bearer token, >= 16 characters).
- Raw tokens are hashed immediately via SHA-256 (`hashOwnerToken`) into `owner_key` and never returned in API responses or logs.
- Cross-owner reads, updates, and deletions return HTTP `404` without exposing whether a `case_id` belongs to another session.
- `legal-knowledge/db/schema.sql` provides future-ready `citizen_cases` and `citizen_case_reminders` tables with owner indexes; runtime storage stays ephemeral unless configured.
