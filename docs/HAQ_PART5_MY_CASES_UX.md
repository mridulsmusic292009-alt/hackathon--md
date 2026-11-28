# HAQ 2.0 — Part 5B My Cases & Case Detail UX

**Component:** `frontend/src/components/CasesView.tsx`  
**Storage & Sync:** `frontend/src/storage/casesStore.ts`, `frontend/src/api/client.ts` (`/api/v1/action-centre/cases`)

---

## 1. Citizen Case Management
- **Local-First Privacy with Session Sync:** Cases are saved in the user's browser under `haq:cases:v1` (`localStorage` with in-memory fallback) and optionally mirrored to `/api/v1/action-centre/cases` using a locally generated SHA-256-hashed `x-citizen-token` (`haq:citizen_token:v1`), wiped cleanly via **Delete All Local Data**.
- **Full Lifecycle Without Clutter:** Citizens can create cases from any problem guidance plan or blank form, edit titles and summaries, choose among 7 clear statuses, filter active/archived/all cases, and **Close Case** (with confirmation dialog) or **Reopen Case** at any time.

## 2. Case Detail & Action Progress
- **Actual Progress Strip:** Computes real counts (`completedActionsCount completed · pendingActionsCount pending`) strictly from steps marked complete by the citizen—no automated completion or synthetic progress bars.
- **Provenance & Traceability:** Distinguishes `Official source verified`, `Haq guidance`, and `Citizen entry` inside the action timeline, surfaces linked **Official Sources** from `guidance_snapshot.sources`, lists **Related Drafts**, and provides a **Your Case Notes** notepad (explicitly warning against entering Aadhaar, PAN, or OTPs).
- **Reminders (In-App Only):** Supports adding, editing, completing, and deleting reminders labeled **User-selected** (`citizen_follow_up`, `document_preparation`, `pending_action`, `authority_follow_up`) or **Official deadline** (`verified_official_deadline` requiring a `source_id`), alongside an explicit disclosure that reminders stay in the browser without SMS, email, or background push claims.
