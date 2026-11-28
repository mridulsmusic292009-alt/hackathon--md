# HAQ 2.0 — Part 5B Draft Workspace UX

**Components:** `frontend/src/components/DraftWorkspace.tsx`, `frontend/src/components/DraftModal.tsx`

---

## 1. Explicit Non-Submission Guardrail
Both the standalone **Draft Workspace** (under `Documents -> Draft Workspace`) and quick-launch **DraftModal** permanently show the required citizen notice:

> *"This is a draft prepared for your review. It has not been submitted to any government department or authority."*  
> (`"यह आपकी समीक्षा के लिए तैयार किया गया ड्राफ्ट है। इसे किसी सरकारी विभाग या प्राधिकरण में जमा नहीं किया गया है।"`)

## 2. Interactive Capabilities
- Supports all **10** official draft templates (`departmental_representation`, `central_cpgrams_grievance`, `central_rti_status`, `up_pension_grievance`, `up_rti_status`, `consumer_complaint_nch`, `labour_unpaid_wages_complaint`, `scholarship_delay_application`, `police_complaint_draft`, `bank_upi_fraud_dispute`) via `POST /api/v1/action-centre/drafts/prepare`.
- Highlights remaining bracketed `[PLACEHOLDERS]` before submission, provides full editable text review, clipboard copy, `.txt` download, official portal instructions, and source references.
- **Browser-Local Draft Saving (`haq:drafts:v1`):** Citizens can save drafts standalone or linked to a `CitizenCase` (`Related Drafts` inside `CasesView`) so they can return, reopen, edit, or delete saved drafts cleanly later.
