# HAQ 2.0 — Part 5B Citizen Action Centre & Authority Directory UX

**Components:** `frontend/src/components/AccessibilityBar.tsx`, `frontend/src/components/ui/NavItem.tsx`, `frontend/src/components/DirectoryView.tsx`, `frontend/src/App.tsx`

---

## 1. Non-Cluttered Navigation Integration
- Keeps Haq's familiar 6-tab top-level architecture (**Home**, **My Cases**, **Documents**, **Services**, **Help & Sources**, **Settings**) while integrating new Action Centre capabilities inside clean two-tab sub-workspaces:
  - **Documents** -> `Document Checklist` + `Draft Workspace`
  - **Services** -> `Verified Authorities & Helplines` + `Scheme Discovery`
- Fixed desktop header navigation spacing at `md` intermediate widths (`px-2.5 text-xs lg:px-3.5 lg:text-sm` in `NavItem.tsx` + `px-3 lg:px-6` in `AccessibilityBar.tsx`) so all 6 tabs and the language button stay cleanly on a single row at `862px` and across `768px..1440px`.

## 2. Traceable Authority Directory
- Integrates `GET /api/v1/action-centre/authorities` coverage explanations (`coverage_note`) alongside verified directory contacts (`tel:` links pinned, `112` emergency access preserved, `Official Portal` external links).
- Displays date-backed verification badges (`Verified: YYYY-MM-DD`) and issuing `source_name` metadata rather than generic unverified seals, and excludes fabricated state-specific phone numbers for unverified states.
