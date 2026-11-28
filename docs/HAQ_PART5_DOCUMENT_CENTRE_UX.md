# HAQ 2.0 — Part 5B Document Centre UX

**Component:** `frontend/src/components/ChecklistView.tsx`

---

## 1. Clear Document Distinctions
- **Breakdown & Filter Controls:** Displays counts and one-tap filter pills across `All`, `Required` (`source_specified`), `Optional` (`commonly_useful`), and `Missing` (`unavailable`) checklist items.
- **Personal Readiness vs Official Verification:** Explicitly communicates that *"Document required" reflects rules guidance; marking "Available" is your personal tracking note only (no file upload or official verification)*, matching `upload_supported: false` and `retention_policy: 'metadata_only_no_binary_storage'` on the Part 5A backend.

## 2. Privacy & Case Linking
- Zero `<input type="file">` controls or server binary storage.
- Citizens can switch seamlessly between case-linked checklists and standalone topic checklists, add custom items, record where a copy was obtained, and jump straight to the **Draft Workspace** sub-tab linked to the same case.
