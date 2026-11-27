# Haq (हक़) — Indian Public-Service Design System

**Source of Truth:** `frontend/src/index.css` & `frontend/src/components/ui/`  
**Stack:** React 19 + TypeScript + Tailwind CSS v4 + `lucide-react` (zero external UI kits)

---

## 1. Colour Token Architecture (`frontend/src/index.css`)

| Role | CSS Token | Light Mode (Default) | High Contrast (`.high-contrast`) | Usage Rule |
|---|---|---|---|---|
| Page Canvas | `--haq-bg` | `#F5F7FA` | `#000000` | Dominant light background |
| Card Surface | `--haq-surface` | `#FFFFFF` | `#0A0A0A` | Primary content cards, header, bottom nav |
| Muted Surface | `--haq-surface-muted` | `#EEF2F6` | `#171717` | Secondary disclosures, subtle wells |
| Primary Navy | `--haq-primary` / `--haq-primary-ink` | `#173B63` / `#FFFFFF` | `#FACC15` / `#000000` | Institutional identity, primary submit CTAs |
| Secondary Blue | `--haq-info` / `--haq-info-surface` | `#28649A` / `#EAF2FA` | `#93C5FD` / `#172554` | Active mobile nav tint, informational callouts, category icon badges |
| Muted Teal | `--haq-accent` / `--haq-accent-surface` | `#28766B` / `#E6F3F0` | `#FB923C` / `#2E1405` | Positive actions, helpful highlights |
| Restrained Saffron | `--haq-saffron` | `#D69A35` | `#FACC15` | Active desktop nav underline only (never button fills) |
| Primary / Muted Ink | `--haq-ink` / `--haq-ink-muted` | `#253344` / `#4A5B6F` | `#FFFFFF` / `#E5E7EB` | Readable body and supporting copy (`>=4.5:1`) |
| Borders | `--haq-border` / `--haq-border-strong` | `#DEE5EB` / `#6F7F90` | `#A3A3A3` / `#FACC15` | Soft card edges; `>=3:1` form control borders |
| Success / Safe | `--haq-safe` / `--haq-safe-surface` | `#247344` / `#EAF6EE` | `#4ADE80` / `#052E16` | Verified citations, legal aid (`15100`), ready status |
| Warning | `--haq-warn` / `--haq-warn-surface` | `#946000` / `#FFF4D6` | `#FDE047` / `#361A03` | Draft-only warnings, unverified states |
| Danger / Emergency | `--haq-danger` / `--haq-danger-surface` | `#B42318` / `#FEF3F2` | `#FF8080` / `#3B0A0A` | Strictly reserved for `112` / emergency / errors / delete confirms |
| Focus Ring | `--haq-focus-ring` | `#28649A` | `#FACC15` | Universal `3px` `:focus-visible` outline |

---

## 2. Typography, Devanagari Readability & Spacing

- **Font Stack:** `"Noto Sans Devanagari", "Plus Jakarta Sans", "Noto Sans", system-ui, -apple-system, "Nirmala UI", "Kohinoor Devanagari", "Segoe UI", Roboto, sans-serif`
- **Devanagari Optical Lift (`frontend/src/index.css`):** `html[lang="hi"] .text-xs` (`0.8125rem`, line-height `1.55`) and `html[lang="hi"] .text-sm` (`0.9375rem`, line-height `1.65`) keep Hindi labels airy and legible.
- **Root Font Scaling:** `html[data-text-scale="normal|large|xlarge"]` scales all `rem` typography cleanly (`100%`, `112.5%`, `125%`).
- **Sticky Header Clearance (WCAG 2.4.11):** `html { scroll-padding-top: 5.5rem; }`.
- **Restrained Geometry:** `--haq-radius-sm` (`4px`), `--haq-radius-md` (`8px`), `--haq-radius-lg` (`10px`), subtle elevation (`--haq-shadow-sm`), zero glassmorphism or decorative gradients.

---

## 3. Navigation & Responsive Layout Patterns

- **Desktop (`>=768px`):** Compact sticky header (`max-w-4xl`) with brand mark, `112` outlined emergency link, Language toggle, `A/A+/A++` text-size button, High Contrast toggle, and quiet underline tabs (`Home`, `My Cases`, `Documents`, `Services`, `Help & Sources`, `Settings`) with `--haq-saffron` active border.
- **Mobile (`<768px`):** Compact header (Brand + `112` + Language + single Accessibility panel button `haq-a11y-panel`) paired with a fixed 6-item bottom navigation bar (`min-h-[56px]`, labelled icons, safe-area inset padding, `pb-28` main clearance).

---

## 4. Shared Component Primitives (`frontend/src/components/ui/`)

All 8 screens share the same 15 accessible primitives: `Button`, `IconButton`, `Card`, `PageHeader`, `NavItem` (`variant="top" | "bottom"`), `FormField`, `Input`, `Select`, `Textarea`, `Tabs`, `StatusBadge`, `AlertBanner`, `Modal`, `ConfirmDialog`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `SuccessBanner`, `SourceRefTag`, `TimelineItem`, `ChecklistRow`, `InfoPanel`, and `Tooltip`.
