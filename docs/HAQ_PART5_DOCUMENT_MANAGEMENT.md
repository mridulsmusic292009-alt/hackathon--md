# HAQ 2.0 — Part 5A Document & Checklist Management

**Module:** `backend/src/actionCentre/caseManager.js` (`attachChecklistToCase`, `updateDocumentItem`, `getMissingDocuments`)  
**Endpoints:** `POST /api/v1/action-centre/cases/:caseId/documents`, `PATCH /api/v1/action-centre/cases/:caseId/documents/:docId`, `GET /api/v1/action-centre/cases/:caseId/documents/missing`

---

## 1. Checklist Structure

Extends `buildDocumentChecklist()` (`backend/src/workflows/checklist.js`) with case-linked tracking:
- `doc_id`, `label`, `description`, `requirement_type` (`required` vs `optional`)
- `validity_or_date_note` (verified validity rules only)
- `status` (`missing | available | not_applicable`), `user_note`, `linked_case_id`, `source_ids[]`

---

## 2. Privacy & Non-Storage Guarantees

- Because dedicated encrypted user file storage is outside current scope, Haq implements **checklist and metadata management only** (`upload_supported: false`, `retention_policy: 'metadata_only_no_binary_storage'`) rather than insecure file uploads.
- `containsSensitiveCredentialRequest()` rejects checklist items or notes asking for Aadhaar, PAN, bank account numbers, passwords, or OTPs.
- All document operations require valid owner-scoped `x-citizen-token`.
