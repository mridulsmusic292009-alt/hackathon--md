# HAQ 2.0 — Part 5B Scheme Discovery UX

**Component:** `frontend/src/components/SchemeDiscoveryView.tsx`  
**Backend Endpoint:** `POST /api/v1/action-centre/schemes/assist`

---

## 1. Plain-Language Eligibility Without Overpromising
- Located under **Services -> Scheme Discovery**, allowing citizens to describe a situation (e.g., pension, scholarship, health care) and optionally specify state (`INDIA_JURISDICTIONS`) and general category (`Senior Citizen`, `Widow`, `Student`, `Divyang`, `BPL`, `General`), with an explicit reminder never to enter Aadhaar, PAN, or bank account numbers.
- Clearly surfaces all 4 backend eligibility states with calm badges and explanations:
  - `potentially_eligible` -> *Potentially eligible (department confirms)* (`guarantees_approval: false`)
  - `additional_information_required` -> *Additional information required* (lists `missing_criteria[]`)
  - `not_enough_evidence_to_determine` -> *Not enough evidence to determine* (also shown cleanly when 0 schemes match)
  - `apparently_not_eligible` -> *Apparently not eligible* (e.g., non-UP residents checking UP-only SSPY schemes)

## 2. Practical Next Information
Each scheme card presents issuing department, jurisdiction scope, plain-language eligibility criteria, documents typically required, key cycle dates, and a direct external **Official Application Link** (`https://...`).
