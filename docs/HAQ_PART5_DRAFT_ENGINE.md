# HAQ 2.0 — Part 5A Application & Complaint Draft Engine

**Module:** `backend/src/actionCentre/draftEngine.js` (`prepareCitizenDraft`)  
**Endpoint:** `POST /api/v1/action-centre/drafts/prepare` (backward-compatible `/api/v1/draft` preserved)

---

## 1. Supported Templates & Aliases

Supports all 10 existing templates in `SUPPORTED_DRAFT_TYPES` plus Action Centre aliases:
- `general_application` -> `departmental_representation`
- `service_request` -> `departmental_representation`
- `grievance_letter` -> `central_cpgrams_grievance`
- `rti_application` -> `central_rti_status`
- `consumer_complaint` -> `consumer_complaint_nch`
- `employment_representation` -> `labour_unpaid_wages_complaint`

---

## 2. Safeguards & Transparency Flags

Every prepared draft includes:
- `editable_placeholders[]` & `missing_details[]` highlighting unfilled `[PLACEHOLDER]` fields.
- `submission_instructions` & `official_portal_url`.
- Resolved `sources[]` (`id`, `title`, `official_url`, `issuing_authority`).
- Mandatory flags: `is_draft_only: true`, `submitted_externally: false`, `is_legal_advice: false`, plus an explicit non-submission/non-lawyer `disclaimer`.
- Optional lightweight linking (`draft_references[]`) onto an owned citizen case without persisting sensitive credentials.
