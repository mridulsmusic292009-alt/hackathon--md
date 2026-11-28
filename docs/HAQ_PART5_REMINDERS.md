# HAQ 2.0 — Part 5A Reminders & Follow-Up Engine

**Module:** `backend/src/actionCentre/reminders.js` (`validateAndCreateReminder`, `createNotificationAdapter`, `REMINDER_TYPES`)  
**Endpoints:** `POST/GET /api/v1/action-centre/cases/:caseId/reminders`, `DELETE /api/v1/action-centre/cases/:caseId/reminders/:reminderId`

---

## 1. Reminder Types & Deadline Verification

Supported types: `citizen_follow_up`, `verified_official_deadline`, `document_preparation`, `pending_action`, `authority_follow_up`.

- Validates strict calendar ISO dates (`YYYY-MM-DD`, rejecting invalid dates like `2026-02-30`).
- Rejects `verified_official_deadline` without a non-empty `source_id` (HTTP `400`), preventing fabricated statutory deadlines.
- Explicitly sets `is_official_deadline` and `authority_responded: false`.

---

## 2. Notification Privacy Model

Begins with in-app reminders (`delivery_channel: 'in_app'`) plus a pluggable `createNotificationAdapter()` whose external delivery stays disabled (`delivered_externally: false`) unless explicitly opted-in (`external_opt_in: true`) and wired to a configured transport.
