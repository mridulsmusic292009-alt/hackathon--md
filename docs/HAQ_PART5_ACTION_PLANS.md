# HAQ 2.0 — Part 5A Action Plans Specification

**Module:** `backend/src/actionCentre/caseManager.js` (`createActionPlanFromGuidance`, `updateActionStep`)  
**Endpoints:** `POST /api/v1/action-centre/cases/:caseId/action-plan`, `PATCH /api/v1/action-centre/cases/:caseId/action-plan/:stepId`

---

## 1. Action Step Schema

Action plans are generated from verified Part 4 guidance (`decision_plan.ordered_next_steps` or `workflow_steps`):
- `step_id`, `order`, `title`, `simple_explanation`, `instructions`
- `relevant_authority`, `official_url`
- `required_documents[]`, `verified_deadline`, `deadline_source_id`
- `dependencies[]`, `completed` (manual boolean), `evidence_references[]`
- `externally_submitted: false` (locked false)

---

## 2. Operational Safeguards

- Citizens can manually edit steps, toggle `completed: true/false` to finish or reopen steps, and refresh plans from updated Part 4 guidance.
- Setting `verified_deadline` requires a non-empty `deadline_source_id` citing supporting official evidence (rejected otherwise).
- Completing steps never automatically sets `case.status = 'resolved'` and never claims Haq filed a complaint externally.
