# Haq (हक़) — Indian Public-Service Design System (`docs/DESIGN_SYSTEM.md`)

**Date:** 2026-11-23  
**Version:** 2.0 (Phase 2 Specification)  
**Target Stack:** React 19 + Vite 6 + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`) + `lucide-react` (`^0.475.0`) + `vite-plugin-pwa`  
**Contract Alignment:** `PROJECT.md § Interface Contracts`, `ORIGINAL_REQUEST.md § R2–R4`, `frontend/src/types.ts`, `docs/UIUX_AUDIT.md`

---

## 1. Visual Identity & Institutional Guardrails

### 1.1 Aesthetic Direction
Haq (हक़) uses a **Restrained Indian Public-Service Civic-Registry & Legal-Aid** aesthetic built for calm clarity under stress:
- **Material metaphor:** Warm archival stone/ivory paper (`#FAF8F4` ground, `#FFFFFF` document cards, `#F2EDE4` secondary registry bands) paired with deep slate-navy ink (`#14213D`) for calm readability, burnt terracotta (`#9A3412`) for primary civic action cues, deep forest emerald (`#166534`) for verified/safe states, and crimson (`#B91C1C`) reserved strictly for emergency `112` safety actions, errors, and destructive confirmations.
- **Structural discipline:** Left-aligned editorial hierarchy, `1px` crisp token borders (`--haq-border` / `--haq-border-strong`), generous whitespace, and clear visual separation between **official verified sources**, **conditional/fact-dependent rules**, **items needing verification**, and **Haq plain-language explanations**.

### 1.2 Explicit Prohibitions (Anti-Patterns)
Every screen, component, icon, and CSS rule MUST strictly avoid:
1. **National-flag tricolour motifs:** No saffron-white-green striped headers, borders, ribbons, or tricolour gradients anywhere in the interface or brand mark.
2. **Ashoka Chakra & official government emblems:** No 24-spoke wheels, Lion Capital of Ashoka, ministry/state crests, court seals, or `.gov.in`-style mastheads.
3. **Government impersonation:** Never present Haq as an official government portal, police e-FIR system, court filing desk, or statutory authority.
4. **Generic AI-chatbot UI:** No conversational chat-bubble streams, typing-dot avatars, sparkle/magic-wand hero hype, fake streaming token animations, or `//`-prefixed code-comment kickers.
5. **Unicode glyphs / emojis as UI icons:** Never use emojis (`📋`, `⚠️`, `🚨`, `📞`, `✅`) or ASCII/Unicode symbols (`▣`, `◊`, `→`, `★`) as structural icons; use `lucide-react` vector SVGs exclusively (only `A` / `A+` / `A++` typographic scale labels and the Devanagari wordmark `हक़` in the brand badge are text).
6. **Excessive gradients, blur glassmorphism, or decorative motion:** No multi-stop hero gradients, floating backdrop-blur cards, parallax, or continuous pulse/bounce animations.
7. **External UI component libraries:** Build exclusively with React + Tailwind CSS v4 + `lucide-react` inside `frontend/src/components/ui/`.

### 1.3 Mandatory Institutional Disclaimers & Emergency Safety

- **Independent Non-Government Platform Disclaimer (required prominently on Home and Settings/About):**
  - **EN:** `"Haq is an independent citizen-assistance platform, not a government authority, court, police department, or law firm. It provides plain-language rights navigation from public sources and is not legal advice."`
  - **HI:** `"हक़ एक स्वतंत्र नागरिक-सहायता मंच है — यह कोई सरकारी विभाग, न्यायालय, पुलिस या लॉ फ़र्म नहीं है। यह सार्वजनिक आधिकारिक स्रोतों पर आधारित सरल जानकारी देता है, कानूनी सलाह नहीं।"`
- **Stateless & Local Privacy Disclosure:** Explicitly inform citizens on Home intake and Settings that queries are processed transiently (`store: false` when Gemini Live is active), sensitive identifiers (Aadhaar, phone, PAN, IFSC, bank account, email, names) are redacted before external AI calls, and saved Cases/Checklists live solely in unencrypted browser `localStorage` with instant confirmed deletion (`clearAllHaqLocalData()`).
- **Always-Reachable Emergency `112`:** A direct `tel:112` CTA (`min-h-[44px]`) MUST remain persistently reachable in the sticky header across all tabs, all viewports (`360px`–`1440px`), offline states, and API error screens.

---

## 2. CSS Token Architecture (`frontend/src/index.css`)

All visual surfaces, text, borders, states, typography, spacing, radii, shadows, focus rings, root font scaling, reduced-motion overrides, and print styles live centrally in `frontend/src/index.css`. Ad-hoc per-screen hex values and Tailwind `text-white` overrides on semantic tokens are forbidden.

### 2.1 Complete CSS Token Definitions

```css
@import "tailwindcss";

:root {
  /* Typography & Measure */
  --haq-font-sans: "Plus Jakarta Sans", "Noto Sans Devanagari", "Noto Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --haq-font-mono: ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, monospace;
  --haq-measure-prose: 68ch;

  /* Spacing Scale (4px base grid) */
  --haq-space-1: 0.25rem;  /* 4px */
  --haq-space-2: 0.5rem;   /* 8px */
  --haq-space-3: 0.75rem;  /* 12px */
  --haq-space-4: 1rem;     /* 16px */
  --haq-space-5: 1.25rem;  /* 20px */
  --haq-space-6: 1.5rem;   /* 24px */
  --haq-space-8: 2rem;     /* 32px */
  --haq-space-10: 2.5rem;  /* 40px */
  --haq-space-12: 3rem;    /* 48px */

  /* Radii & Elevation */
  --haq-radius-sm: 0.375rem; /* 6px */
  --haq-radius-md: 0.625rem; /* 10px */
  --haq-radius-lg: 0.875rem; /* 14px */
  --haq-radius-full: 9999px;
  --haq-shadow-sm: 0 1px 2px 0 rgba(20, 33, 61, 0.06);
  --haq-shadow-md: 0 8px 24px -4px rgba(20, 33, 61, 0.12), 0 2px 6px -1px rgba(20, 33, 61, 0.06);
  --haq-scrim: rgba(20, 33, 61, 0.58);

  /* Surfaces — Warm Civic Ivory/Stone */
  --haq-bg: #FAF8F4;
  --haq-surface: #FFFFFF;
  --haq-surface-muted: #F2EDE4;
  --haq-surface-elevated: #FFFFFF;

  /* Ink — Deep Slate-Navy */
  --haq-ink: #14213D;
  --haq-ink-muted: #3B4A66;
  --haq-ink-subtle: #4E5C75;

  /* Borders (WCAG 1.4.11 >= 3.0:1 across all surfaces) */
  --haq-border: #8E8475;
  --haq-border-strong: #5C5347;

  /* Brand Primary (Deep Slate-Navy) */
  --haq-primary: #14213D;
  --haq-primary-hover: #1E3159;
  --haq-primary-ink: #FFFFFF;

  /* Brand Accent (Burnt Terracotta) */
  --haq-accent: #9A3412;
  --haq-accent-hover: #7C2D12;
  --haq-accent-ink: #FFFFFF;
  --haq-accent-surface: #FFF3EB;
  --haq-accent-surface-ink: #7C2D12;
  --haq-accent-border: #C2410C;

  /* Semantic: Danger (Emergency / Error / Destructive) */
  --haq-danger: #B91C1C;
  --haq-danger-hover: #991B1B;
  --haq-danger-ink: #FFFFFF;
  --haq-danger-surface: #FEF2F2;
  --haq-danger-surface-ink: #7F1D1D;
  --haq-danger-border: #DC2626;

  /* Semantic: Safe (Verified / Resolved / Legal Aid) */
  --haq-safe: #166534;
  --haq-safe-hover: #14532D;
  --haq-safe-ink: #FFFFFF;
  --haq-safe-surface: #ECFDF5;
  --haq-safe-surface-ink: #14532D;
  --haq-safe-border: #15803D;

  /* Semantic: Warn (Conditional / Needs Verification / Pending) */
  --haq-warn: #92400E;
  --haq-warn-ink: #FFFFFF;
  --haq-warn-surface: #FEF3C7;
  --haq-warn-surface-ink: #78350F;
  --haq-warn-border: #B45309;

  /* Semantic: Info (Official Citation / Guidance / Waiting) */
  --haq-info: #1E40AF;
  --haq-info-ink: #FFFFFF;
  --haq-info-surface: #EFF6FF;
  --haq-info-surface-ink: #1E3A8A;
  --haq-info-border: #2563EB;

  /* Semantic: Neutral (Archived / Draft / Secondary Tag) */
  --haq-neutral: #475569;
  --haq-neutral-ink: #FFFFFF;
  --haq-neutral-surface: #F1F5F9;
  --haq-neutral-surface-ink: #334155;
  --haq-neutral-border: #64748B;

  /* Focus Ring */
  --haq-focus-ring: #1D4ED8;
}

html.high-contrast {
  --haq-shadow-sm: none;
  --haq-shadow-md: none;
  --haq-scrim: rgba(0, 0, 0, 0.85);

  /* Surfaces */
  --haq-bg: #000000;
  --haq-surface: #0A0A0A;
  --haq-surface-muted: #171717;
  --haq-surface-elevated: #141414;

  /* Ink */
  --haq-ink: #FFFFFF;
  --haq-ink-muted: #E5E7EB;
  --haq-ink-subtle: #D1D5DB;

  /* Borders */
  --haq-border: #A3A3A3;
  --haq-border-strong: #FACC15;

  /* Brand Primary */
  --haq-primary: #FACC15;
  --haq-primary-hover: #FDE047;
  --haq-primary-ink: #000000;

  /* Brand Accent */
  --haq-accent: #FB923C;
  --haq-accent-hover: #FDBA74;
  --haq-accent-ink: #000000;
  --haq-accent-surface: #2E1405;
  --haq-accent-surface-ink: #FED7AA;
  --haq-accent-border: #FB923C;

  /* Semantic: Danger */
  --haq-danger: #FF8080;
  --haq-danger-hover: #FCA5A5;
  --haq-danger-ink: #000000;
  --haq-danger-surface: #3B0A0A;
  --haq-danger-surface-ink: #FECACA;
  --haq-danger-border: #FF8080;

  /* Semantic: Safe */
  --haq-safe: #4ADE80;
  --haq-safe-hover: #86EFAC;
  --haq-safe-ink: #000000;
  --haq-safe-surface: #052E16;
  --haq-safe-surface-ink: #BBF7D0;
  --haq-safe-border: #4ADE80;

  /* Semantic: Warn */
  --haq-warn: #FDE047;
  --haq-warn-ink: #000000;
  --haq-warn-surface: #361A03;
  --haq-warn-surface-ink: #FEF08A;
  --haq-warn-border: #FDE047;

  /* Semantic: Info */
  --haq-info: #93C5FD;
  --haq-info-ink: #000000;
  --haq-info-surface: #172554;
  --haq-info-surface-ink: #DBEAFE;
  --haq-info-border: #93C5FD;

  /* Semantic: Neutral */
  --haq-neutral: #E2E8F0;
  --haq-neutral-ink: #000000;
  --haq-neutral-surface: #1E293B;
  --haq-neutral-surface-ink: #F1F5F9;
  --haq-neutral-border: #CBD5E1;

  /* Focus Ring */
  --haq-focus-ring: #FACC15;
}

/* Root Font Scaling (scales all Tailwind rem utilities uniformly) */
html {
  font-size: 100%; /* 16px baseline */
}
html[data-text-scale="normal"] {
  font-size: 100%;
}
html[data-text-scale="large"] {
  font-size: 112.5%; /* 18px */
}
html[data-text-scale="xlarge"] {
  font-size: 125%; /* 20px */
}

body {
  background-color: var(--haq-bg);
  color: var(--haq-ink);
  font-family: var(--haq-font-sans);
  line-height: 1.6;
}

/* Universal Keyboard Focus Indicator */
:where(button, a, input, textarea, select, summary, [tabindex]):focus-visible {
  outline: 3px solid var(--haq-focus-ring);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

@media print {
  .no-print {
    display: none !important;
  }
  html, body {
    background: #FFFFFF !important;
    color: #000000 !important;
    font-size: 11pt !important;
  }
  * {
    box-shadow: none !important;
  }
}
```

### 2.2 Temporary Backward-Compatibility Alias Mapping (M2–M4 Migration)
While migrating screens incrementally during M2–M4 (remove once M4 completes):
```css
:root, html.high-contrast {
  --haq-primary-bg: var(--haq-primary);
  --haq-badge-ok-bg: var(--haq-safe-surface);
  --haq-badge-ok-ink: var(--haq-safe-surface-ink);
  --haq-badge-warn-bg: var(--haq-warn-surface);
  --haq-badge-warn-ink: var(--haq-warn-surface-ink);
  --haq-badge-info-bg: var(--haq-info-surface);
  --haq-badge-info-ink: var(--haq-info-surface-ink);
}
```

### 2.3 Mathematically Verified Contrast Matrix — Default Mode (`:root`)

Computed via WCAG 2.1/2.2 relative luminance formula `((L1 + 0.05) / (L2 + 0.05))`. Minimum bar: **`>= 4.5:1`** normal text, **`>= 3.0:1`** UI borders, icons, and focus rings.

#### Text Pairs (`:root`)
| Pair | Foreground | Background | Ratio | Status |
|---|---|---|---|---|
| `--haq-ink` on `--haq-bg` | `#14213D` | `#FAF8F4` | **15.06:1** | PASS |
| `--haq-ink` on `--haq-surface` / `--haq-surface-elevated` | `#14213D` | `#FFFFFF` | **15.97:1** | PASS |
| `--haq-ink` on `--haq-surface-muted` | `#14213D` | `#F2EDE4` | **13.70:1** | PASS |
| `--haq-ink-muted` on `--haq-bg` | `#3B4A66` | `#FAF8F4` | **8.40:1** | PASS |
| `--haq-ink-muted` on `--haq-surface` | `#3B4A66` | `#FFFFFF` | **8.91:1** | PASS |
| `--haq-ink-muted` on `--haq-surface-muted` | `#3B4A66` | `#F2EDE4` | **7.64:1** | PASS |
| `--haq-ink-subtle` on `--haq-bg` | `#4E5C75` | `#FAF8F4` | **6.36:1** | PASS |
| `--haq-ink-subtle` on `--haq-surface` | `#4E5C75` | `#FFFFFF` | **6.75:1** | PASS |
| `--haq-ink-subtle` on `--haq-surface-muted` | `#4E5C75` | `#F2EDE4` | **5.79:1** | PASS |
| `--haq-primary-ink` on `--haq-primary` | `#FFFFFF` | `#14213D` | **15.97:1** | PASS |
| `--haq-primary-ink` on `--haq-primary-hover` | `#FFFFFF` | `#1E3159` | **12.81:1** | PASS |
| `--haq-accent-ink` on `--haq-accent` | `#FFFFFF` | `#9A3412` | **7.31:1** | PASS |
| `--haq-accent-ink` on `--haq-accent-hover` | `#FFFFFF` | `#7C2D12` | **9.37:1** | PASS |
| `--haq-accent` on `--haq-bg` / `--haq-surface` / `--haq-surface-muted` | `#9A3412` | `#FAF8F4` / `#FFFFFF` / `#F2EDE4` | **6.89 / 7.31 / 6.27:1** | PASS |
| `--haq-accent-surface-ink` / `--haq-accent` on `--haq-accent-surface` | `#7C2D12` / `#9A3412` | `#FFF3EB` | **8.60 / 6.71:1** | PASS |
| `--haq-danger-ink` on `--haq-danger` / `--haq-danger-hover` | `#FFFFFF` | `#B91C1C` / `#991B1B` | **6.47 / 8.31:1** | PASS |
| `--haq-danger` on `--haq-surface` / `--haq-surface-muted` | `#B91C1C` | `#FFFFFF` / `#F2EDE4` | **6.47 / 5.55:1** | PASS |
| `--haq-danger-surface-ink` / `--haq-danger` on `--haq-danger-surface` | `#7F1D1D` / `#B91C1C` | `#FEF2F2` | **9.16 / 5.91:1** | PASS |
| `--haq-safe-ink` on `--haq-safe` / `--haq-safe-hover` | `#FFFFFF` | `#166534` / `#14532D` | **7.13 / 9.11:1** | PASS |
| `--haq-safe` on `--haq-surface` / `--haq-surface-muted` | `#166534` | `#FFFFFF` / `#F2EDE4` | **7.13 / 6.11:1** | PASS |
| `--haq-safe-surface-ink` / `--haq-safe` on `--haq-safe-surface` | `#14532D` / `#166534` | `#ECFDF5` | **8.65 / 6.77:1** | PASS |
| `--haq-warn-ink` on `--haq-warn` | `#FFFFFF` | `#92400E` | **7.09:1** | PASS |
| `--haq-warn` on `--haq-surface` / `--haq-surface-muted` | `#92400E` | `#FFFFFF` / `#F2EDE4` | **7.09 / 6.08:1** | PASS |
| `--haq-warn-surface-ink` / `--haq-warn` on `--haq-warn-surface` | `#78350F` / `#92400E` | `#FEF3C7` | **8.15 / 6.37:1** | PASS |
| `--haq-info-ink` on `--haq-info` | `#FFFFFF` | `#1E40AF` | **8.72:1** | PASS |
| `--haq-info` on `--haq-surface` / `--haq-surface-muted` | `#1E40AF` | `#FFFFFF` / `#F2EDE4` | **8.72 / 7.48:1** | PASS |
| `--haq-info-surface-ink` / `--haq-info` on `--haq-info-surface` | `#1E3A8A` / `#1E40AF` | `#EFF6FF` | **9.52 / 8.01:1** | PASS |
| `--haq-neutral-ink` on `--haq-neutral` | `#FFFFFF` | `#475569` | **7.58:1** | PASS |
| `--haq-neutral` on `--haq-surface` / `--haq-surface-muted` | `#475569` | `#FFFFFF` / `#F2EDE4` | **7.58 / 6.50:1** | PASS |
| `--haq-neutral-surface-ink` / `--haq-neutral` on `--haq-neutral-surface` | `#334155` / `#475569` | `#F1F5F9` | **9.45 / 6.92:1** | PASS |
| `--haq-ink` on any `--haq-*-surface` | `#14213D` | `#FFF3EB`..`#F1F5F9` | **14.35–15.16:1** | PASS |

#### UI Borders & Focus Pairs (`:root`, Required `>= 3.0:1`)
| Pair | Token | Surface | Ratio | Status |
|---|---|---|---|---|
| `--haq-border` on `--haq-surface` | `#8E8475` | `#FFFFFF` | **3.68:1** | PASS |
| `--haq-border` on `--haq-bg` | `#8E8475` | `#FAF8F4` | **3.47:1** | PASS |
| `--haq-border` on `--haq-surface-muted` | `#8E8475` | `#F2EDE4` | **3.16:1** | PASS |
| `--haq-border-strong` on `--haq-surface` / `--haq-bg` / `--haq-surface-muted` | `#5C5347` | `#FFFFFF` / `#FAF8F4` / `#F2EDE4` | **7.54 / 7.11 / 6.47:1** | PASS |
| `--haq-focus-ring` on `--haq-surface` / `--haq-bg` / `--haq-surface-muted` | `#1D4ED8` | `#FFFFFF` / `#FAF8F4` / `#F2EDE4` | **6.70 / 6.32 / 5.75:1** | PASS |
| `--haq-accent-border` on `--haq-accent-surface` / `--haq-surface` | `#C2410C` | `#FFF3EB` / `#FFFFFF` | **4.75 / 5.18:1** | PASS |
| `--haq-danger-border` on `--haq-danger-surface` / `--haq-bg` | `#DC2626` | `#FEF2F2` / `#FAF8F4` | **4.41 / 4.55:1** | PASS |
| `--haq-safe-border` on `--haq-safe-surface` / `--haq-bg` | `#15803D` | `#ECFDF5` / `#FAF8F4` | **4.76 / 4.73:1** | PASS |
| `--haq-warn-border` on `--haq-warn-surface` / `--haq-bg` | `#B45309` | `#FEF3C7` / `#FAF8F4` | **4.51 / 4.73:1** | PASS |
| `--haq-info-border` on `--haq-info-surface` / `--haq-bg` | `#2563EB` | `#EFF6FF` / `#FAF8F4` | **4.75 / 4.87:1** | PASS |
| `--haq-neutral-border` on `--haq-neutral-surface` / `--haq-bg` | `#64748B` | `#F1F5F9` / `#FAF8F4` | **4.34 / 4.49:1** | PASS |

### 2.4 Mathematically Verified Contrast Matrix — High-Contrast Mode (`html.high-contrast`)

#### Text Pairs (`html.high-contrast`)
| Pair | Foreground | Background | Ratio | Status |
|---|---|---|---|---|
| `--haq-ink` on `--haq-bg` / `--haq-surface` / `--haq-surface-muted` / `--haq-surface-elevated` | `#FFFFFF` | `#000000` / `#0A0A0A` / `#171717` / `#141414` | **21.00 / 19.80 / 17.93 / 18.42:1** | PASS |
| `--haq-ink-muted` on `--haq-bg` / `--haq-surface` / `--haq-surface-muted` | `#E5E7EB` | `#000000` / `#0A0A0A` / `#171717` | **16.96 / 15.99 / 14.48:1** | PASS |
| `--haq-ink-subtle` on `--haq-bg` / `--haq-surface` / `--haq-surface-muted` | `#D1D5DB` | `#000000` / `#0A0A0A` / `#171717` | **14.25 / 13.44 / 12.17:1** | PASS |
| `--haq-primary-ink` on `--haq-primary` / `--haq-primary-hover` | `#000000` | `#FACC15` / `#FDE047` | **13.71 / 15.93:1** | PASS |
| `--haq-primary` on `--haq-bg` / `--haq-surface` / `--haq-surface-muted` | `#FACC15` | `#000000` / `#0A0A0A` / `#171717` | **13.71 / 12.93 / 11.71:1** | PASS |
| `--haq-accent-ink` on `--haq-accent` / `--haq-accent-hover` | `#000000` | `#FB923C` / `#FDBA74` | **9.28 / 12.45:1** | PASS |
| `--haq-accent-surface-ink` / `--haq-accent` on `--haq-accent-surface` | `#FED7AA` / `#FB923C` | `#2E1405` | **12.73 / 7.62:1** | PASS |
| `--haq-danger-ink` on `--haq-danger` / `--haq-danger-hover` | `#000000` | `#FF8080` / `#FCA5A5` | **8.65 / 11.06:1** | PASS |
| `--haq-danger-surface-ink` / `--haq-danger` on `--haq-danger-surface` | `#FECACA` / `#FF8080` | `#3B0A0A` | **11.77 / 7.01:1** | PASS |
| `--haq-safe-ink` on `--haq-safe` / `--haq-safe-hover` | `#000000` | `#4ADE80` / `#86EFAC` | **12.05 / 14.96:1** | PASS |
| `--haq-safe-surface-ink` / `--haq-safe` on `--haq-safe-surface` | `#BBF7D0` / `#4ADE80` | `#052E16` | **12.30 / 8.55:1** | PASS |
| `--haq-warn-ink` on `--haq-warn` | `#000000` | `#FDE047` | **15.93:1** | PASS |
| `--haq-warn-surface-ink` / `--haq-warn` on `--haq-warn-surface` | `#FEF08A` / `#FDE047` | `#361A03` | **13.82 / 12.20:1** | PASS |
| `--haq-info-ink` on `--haq-info` | `#000000` | `#93C5FD` | **11.65:1** | PASS |
| `--haq-info-surface-ink` / `--haq-info` on `--haq-info-surface` | `#DBEAFE` / `#93C5FD` | `#172554` | **12.04 / 8.15:1** | PASS |
| `--haq-neutral-ink` on `--haq-neutral` | `#000000` | `#E2E8F0` | **17.03:1** | PASS |
| `--haq-neutral-surface-ink` / `--haq-neutral` on `--haq-neutral-surface` | `#F1F5F9` / `#E2E8F0` | `#1E293B` | **13.35 / 11.87:1** | PASS |

#### UI Borders & Focus Pairs (`html.high-contrast`, Required `>= 3.0:1`)
| Pair | Token | Surface | Ratio | Status |
|---|---|---|---|---|
| `--haq-border` on `--haq-bg` / `--haq-surface` | `#A3A3A3` | `#000000` / `#0A0A0A` | **8.33 / 7.85:1** | PASS |
| `--haq-border-strong` on `--haq-bg` / `--haq-surface` / `--haq-surface-muted` | `#FACC15` | `#000000` / `#0A0A0A` / `#171717` | **13.71 / 12.93 / 11.71:1** | PASS |
| `--haq-focus-ring` on `--haq-bg` / `--haq-surface` / `--haq-surface-muted` | `#FACC15` | `#000000` / `#0A0A0A` / `#171717` | **13.71 / 12.93 / 11.71:1** | PASS |
| Semantic `*-border` on `*-surface` | `#FB923C` / `#FF8080` / `#4ADE80` / `#FDE047` / `#93C5FD` / `#CBD5E1` | Respective `*-surface` | **7.01–12.20:1** | PASS |

---

## 3. Devanagari + Latin Typography Scale

### 3.1 Font Loading, `<html lang>` Sync & Offline PWA Fallback
- **Font stack:** `Plus Jakarta Sans` (Latin geometric-humanist, weights `400, 500, 600, 700, 800`) + `Noto Sans Devanagari` (Devanagari script, weights `400, 500, 600, 700`).
- **Loading strategy (`frontend/index.html` + `frontend/vite.config.ts`):**
  1. Load Google Fonts stylesheet with `display=swap` (or bundle `.woff2` subsets under `frontend/public/fonts/` so VitePWA `globPatterns: ['**/*.{js,css,html,svg,png,woff2}']` precaches them offline).
  2. Never block first paint on external font networks: `--haq-font-sans` falls back immediately to OS Devanagari/Latin sans (`system-ui`, `"Nirmala UI"`, `"Kohinoor Devanagari"`, `"Segoe UI"`, `Roboto`, `sans-serif`).
- **Dynamic `<html lang>` synchronization:** `App.tsx` MUST run `document.documentElement.lang = lang` (`"hi"` or `"en"`) and update localized `document.title` whenever `lang` changes so screen readers switch pronunciation engines accurately.

### 3.2 Script-Safe Type Hierarchy, Measure & Root Scaling
Devanagari *matras* (vertical vowel marks above the *shirorekha* headline and below the baseline) require generous line-height and control padding so glyphs never clip when scaling to `A++` (`125%`).

| Role | Semantic Element | Base Size (`rem` @ 100%) | Line Height | Weight | Layout & Wrapping Rules |
|---|---|---|---|---|---|
| **Page Title** | `<h1>` (`PageHeader`) | `1.5rem` (24px) mobile / `1.75rem` (28px) sm+ | `1.35` (HI `1.45`) | `700`–`800` | Reserved for active view title (masthead brand uses `<span>`); never `truncate` |
| **Section Heading** | `<h2>` | `1.25rem` (20px) | `1.40` (HI `1.50`) | `700` | Strict `h1 -> h2 -> h3` order; zero skipped heading levels |
| **Card / Sub-heading** | `<h3>` | `1.0625rem` (17px) | `1.45` (HI `1.55`) | `700` | Inside `Card`, `InfoPanel`, `TimelineItem` |
| **Body Prose** | `<p>`, `<li>` | `1rem` (16px) | **`1.60`–`1.65`** | `400`–`500` | `max-w-[68ch]` (`--haq-measure-prose`) on long-form guidance |
| **Secondary / Helper** | `<p>`, field hints | `0.875rem` (14px) | `1.55` | `400`–`500` | Color `--haq-ink-muted` (`>= 7.64:1` default) |
| **Metadata / Badge** | `<span>`, labels | `0.75rem` (12px) | `1.45` | `600` | Color `--haq-ink-subtle` (`>= 5.79:1` default); never `< 12px` (`0.75rem`) |
| **Numbers & Dates** | `.tabular-nums` | inherits | inherits | `600`–`800` | `font-variant-numeric: tabular-nums` on `112`, dates, counts, progress |
| **Long URLs / Refs** | `SourceRefTag`, links | `0.75rem`–`0.875rem` | `1.50` | `500` | `break-all` / `overflow-wrap: anywhere` inside `min-w-0` so `360px` never overflows |

- **Root Scaling (`html[data-text-scale]`):** Controlled on `<html>` (`normal`: `100%` / `16px`, `large`: `112.5%` / `18px`, `xlarge`: `125%` / `20px`) so all Tailwind `rem` classes scale uniformly without horizontal overflow at `360px`.

---

## 4. `lucide-react` Iconography Rules

1. **Vector-only policy:** Import icons exclusively from `lucide-react`. Zero emoji characters, zero unicode symbols (`▣`, `◊`, `→`), zero raster PNG icons.
2. **Uniform stroke & size tokens:**
   - Stroke width: `strokeWidth={1.85}` consistently across all layers.
   - Size tiers: `sm` = `h-4 w-4` (`16px` inside buttons, badges, inline metadata), `md` = `h-5 w-5` (`20px` inside nav items, alerts, section headers), `lg` = `h-6 w-6` (`24px` inside emergency banners, empty/error states).
3. **Accessibility semantics:**
   - **Beside visible text:** MUST include `aria-hidden="true"` and `shrink-0`.
   - **Icon-only control (`IconButton`):** MUST pass localized `ariaLabel` (`aria-label`), `aria-pressed` / `aria-expanded` where stateful, and enforce `min-h-[44px] min-w-[44px]`.
   - **Standalone informative icon:** MUST provide `role="img"` + `aria-label`.
4. **Contrast:** Informative icons MUST maintain `>= 3.0:1` non-text contrast against adjacent surfaces.

---

## 5. Reusable Component Specifications & TypeScript APIs (`frontend/src/components/ui/`)

All 23 primitives MUST reside in `frontend/src/components/ui/` and export cleanly from `frontend/src/components/ui/index.ts`. Every interactive control enforces `:focus-visible` (`3px solid var(--haq-focus-ring)`), `min-h-[44px]` touch target height, and full WCAG 2.2 AA contrast in both default and `html.high-contrast`.

### 5.1 `Button` & `IconButton`
- **`Button`:** Variants `primary`, `accent`, `secondary`, `ghost`, `danger`, `safe`; sizes `sm` (`min-h-[44px] px-3 text-xs`), `md` (`min-h-[44px] px-4 text-sm`), `lg` (`min-h-[48px] px-5 text-base`). Supports `loading` (`aria-busy="true"`, inline `Loader2` `aria-hidden="true"`), `disabled` (`opacity-55 cursor-not-allowed`), `leftIcon`, `rightIcon`, `fullWidth`.
- **`IconButton`:** Enforces `ariaLabel` (non-optional), `min-h-[44px] min-w-[44px]`, optional `pressed` (`aria-pressed`), optional `expanded` (`aria-expanded`).

```ts
export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'safe';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  ariaLabel: string;
  icon: React.ReactNode;
  variant?: 'secondary' | 'ghost' | 'primary' | 'accent' | 'danger';
  size?: 'md' | 'lg';
  pressed?: boolean;
  expanded?: boolean;
  tooltip?: string;
}
```

### 5.2 `Card`, `PageHeader` & `NavItem`
- **`Card`:** Container (`section` | `article` | `div`) with `surface` (`default` | `muted` | `elevated`), `tone` (`default` | `accent` | `danger` | `safe` | `warn` | `info`), `padding` (`none` | `sm` | `md` | `lg`), crisp `1px` border, `--haq-radius-lg`.
- **`PageHeader`:** Renders semantic `<h1>`, optional plain-language `subtitle`, optional `badge`, and responsive wrapping `actions` slot.
- **`NavItem`:** Navigation button (`aria-current={active ? 'page' : undefined}`, `min-h-[44px]`) typed with `NavTab` (`frontend/src/types.ts`), icon (`aria-hidden="true"`), localized `label`, and optional `badgeCount` (`tabular-nums`, paired high-contrast token surface/ink).

```ts
export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'section' | 'article' | 'div';
  surface?: 'default' | 'muted' | 'elevated';
  tone?: 'default' | 'accent' | 'danger' | 'safe' | 'warn' | 'info';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export interface NavItemProps {
  id: NavTab | string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  badgeCount?: number;
  badgeTone?: 'accent' | 'danger' | 'neutral';
  badgeAriaLabel?: string;
}
```

### 5.3 Form Controls: `FormField`, `Input`, `Select` & `Textarea`
- **`FormField`:** Connects `<label htmlFor={id}>` (with localized explicit `requiredText`/`optionalText`, never `*` alone), optional `hint` (`id={`${id}-hint`}`), control slot (`aria-invalid`, `aria-required`, `aria-describedby`), and inline `error` (`id={`${id}-error`}`, `role="alert"`).
- **`Input`, `Select`, `Textarea`:** Enforce `min-h-[44px]`, `text-base` (`16px`, prevents mobile iOS zoom), `leading-[1.5]` (protects Devanagari *matras*), and `--haq-border-strong` (`>= 3.0:1` border contrast; switches to `2px` `--haq-danger-border` when `hasError`). `Textarea` supports optional character counter near `maxLength`.

```ts
export interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  optionalText?: string;
  requiredText?: string;
  hint?: string;
  error?: string;
  children: (a11yProps: {
    id: string;
    'aria-invalid'?: boolean;
    'aria-required'?: boolean;
    'aria-describedby'?: string;
  }) => React.ReactNode;
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
  maxLength?: number;
  currentLength?: number;
}
```

### 5.4 `Tabs`
- `role="tablist"` container (`aria-label`) with `role="tab"` buttons (`min-h-[44px]`, `aria-selected`, roving `tabIndex={active ? 0 : -1}`), supporting `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation and wrapping cleanly on `360px` without hidden horizontal clipping.

```ts
export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  ariaLabel: string;
  items: Array<TabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
  variant?: 'pill' | 'underline';
}
```

### 5.5 `StatusBadge` (All 7 `CaseStatus` Values + Generic Semantic Badges)
- Always pairs semantic surface + border + high-contrast ink + `lucide-react` icon (`aria-hidden="true"`) + explicit text label (never color-only):

| `CaseStatus` (`types.ts`) | Semantic Tone | Token Surface / Ink / Border | `lucide-react` Icon | EN Label | HI Label |
|---|---|---|---|---|---|
| `new` | `info` | `--haq-info-surface` / `--haq-info-surface-ink` / `--haq-info-border` | `CircleDot` | New | नया मामला |
| `understanding` | `accent` | `--haq-accent-surface` / `--haq-accent-surface-ink` / `--haq-accent-border` | `BookOpen` | Understanding | समझा जा रहा है |
| `action_required` | `warn` | `--haq-warn-surface` / `--haq-warn-surface-ink` / `--haq-warn-border` | `AlertCircle` | Action required | कार्रवाई बाकी |
| `waiting_response` | `info` | `--haq-info-surface` / `--haq-info-surface-ink` / `--haq-info-border` | `Clock` | Waiting for department | विभाग के जवाब की प्रतीक्षा |
| `follow_up_required` | `danger` | `--haq-danger-surface` / `--haq-danger-surface-ink` / `--haq-danger-border` | `BellRing` | Follow-up required | फॉलो-अप ज़रूरी |
| `resolved` | `safe` | `--haq-safe-surface` / `--haq-safe-surface-ink` / `--haq-safe-border` | `CheckCircle2` | Resolved | सुलझ गया |
| `archived` | `neutral` | `--haq-neutral-surface` / `--haq-neutral-surface-ink` / `--haq-neutral-border` | `Archive` | Archived | संग्रहीत |

```ts
export type SemanticTone = 'info' | 'safe' | 'warn' | 'danger' | 'accent' | 'neutral';

export interface StatusBadgeProps {
  tone?: SemanticTone;
  caseStatus?: CaseStatus;
  lang?: UILanguage;
  label?: string;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
}
```

### 5.6 `AlertBanner`
- Structured notification box (`--haq-{tone}-surface`, `2px` `--haq-{tone}-border`, `--haq-{tone}-surface-ink`) with leading icon (`aria-hidden="true"`), optional `title`, `children`, `actions`, and optional dismiss `IconButton`. Uses `role="alert"` + `aria-live="assertive"` when `urgent` or `danger`, else `role="status"` + `aria-live="polite"`.

```ts
export interface AlertBannerProps {
  tone: Exclude<SemanticTone, 'neutral'>;
  title?: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  urgent?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
}
```

### 5.7 `Modal` & `ConfirmDialog`
- **`Modal` (WCAG 2.2 Dialog Pattern):**
  - `role="dialog"`, `aria-modal="true"`, `aria-labelledby={titleId}`, optional `aria-describedby={descId}`.
  - **Initial focus:** Moves focus to `initialFocusRef` or first focusable descendant inside the dialog on open.
  - **Focus trap:** Wraps `Tab` and `Shift+Tab` strictly inside dialog descendants.
  - **Escape close:** Closes on `Escape` unless `closeOnEscape === false`. When dialogs are nested (e.g., `ConfirmDialog` over `DraftModal`), `Escape` MUST close only the topmost dialog so dismissing the confirmation does not close the underlying modal.
  - **Return focus:** Stores pre-open `document.activeElement` and restores focus to it on close/unmount.
  - **Body scroll lock:** Ref-counts open dialogs (or captures/restores the previous `document.body.style.overflow` value) so closing a nested `ConfirmDialog` preserves scroll lock while the parent `Modal` remains open and restores original overflow only when the last modal closes.
- **`ConfirmDialog`:** Composes `Modal` (`closeOnBackdropClick={false}`) for destructive/overwrite actions (`delete case`, `delete step/reminder`, `overwrite draft`, `delete all local device data`).

```ts
export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  closeLabel: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  closeOnEscape?: boolean;
  closeOnBackdropClick?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'danger' | 'warn';
  loading?: boolean;
}
```

### 5.8 State Feedback Primitives: `LoadingSkeleton`, `EmptyState`, `ErrorState` & `SuccessBanner`
- **`LoadingSkeleton`:** Pulse placeholder blocks (`motion-reduce:animate-none`) with `role="status"` + `aria-live="polite"` and clear localized status text (`label`); zero fake `%` progress bars.
- **`EmptyState`:** Calm `--haq-surface-muted` container with `24px` icon (`aria-hidden="true"`), `title`, plain-language `description`, and next-step `action` / `secondaryAction`.
- **`ErrorState`:** `--haq-danger-surface` (`role="alert"`) with understandable recovery copy (never raw stack traces), `onRetry` `Button`, and optional `actions` (such as `tel:112`).
- **`SuccessBanner`:** `--haq-safe-surface` (`role="status"`, `aria-live="polite"`) rendered strictly after verified completion.

```ts
export interface LoadingSkeletonProps {
  label: string;
  lines?: number;
  variant?: 'card' | 'list' | 'guidance';
}

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}

export interface ErrorStateProps {
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
  actions?: React.ReactNode;
}

export interface SuccessBannerProps {
  message: string;
  detail?: string;
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
}
```

### 5.9 Domain Civic Primitives: `SourceRefTag`, `TimelineItem`, `ChecklistRow`, `InfoPanel` & `Tooltip`
- **`SourceRefTag`:** Citation badge/link (`BookOpen` / `ShieldCheck`, `sourceId`, `label`, optional external `href` with `break-all` & `min-h-[44px]` tap row).
- **`TimelineItem`:** Step/history item with `44x44px` completion toggle, provenance badge (`official_source_verified` | `haq_guidance` | `citizen_entry`), reference/department/follow-up metadata, `sourceIds`, and `44x44px` edit/delete actions.
- **`ChecklistRow`:** Document readiness row showing `requirementLevel` (`source_specified` | `commonly_useful` | `custom`), `whyNeeded`, `whereToGet`, optional `sourceIds` (`SourceRefTag` citations from `ChecklistItem` / `CaseChecklistStateItem`), `min-h-[44px]` 3-state selector (`available` | `unavailable` | `not_applicable` with `aria-pressed`), labeled `obtainedFrom` input, and `44x44px` custom delete (`IconButton`). Never renders file upload controls.
- **`InfoPanel`:** Epistemic/explanation container (`tone`, `title`, optional `headingLevel?: 'h2' | 'h3'` to preserve strict `h1 -> h2 -> h3` hierarchy whether placed directly under `<PageHeader>` or inside an `<h2>` section, optional `badge`, `collapsible` with `aria-expanded`).
- **`Tooltip`:** Click + focus + Escape accessible disclosure (`aria-expanded` button, max-width `280px`, never hover-only on touch).

```ts
export interface SourceRefTagProps {
  sourceId: string;
  label?: string;
  href?: string;
  verified?: boolean;
  onSelect?: (sourceId: string) => void;
}

export interface TimelineItemProps {
  id: string;
  title: string;
  date?: string;
  stepNumber?: number;
  completed?: boolean;
  onToggleComplete?: () => void;
  toggleAriaLabel?: string;
  provenance?: TimelineProvenance;
  provenanceLabel?: string;
  referenceNumber?: string;
  department?: string;
  responseSummary?: string;
  nextFollowUpDate?: string;
  notes?: string;
  sourceIds?: string[];
  actions?: React.ReactNode;
}

export interface ChecklistRowProps {
  id: string;
  label: string;
  whyNeeded: string;
  whereToGet?: string;
  requirementLevel: 'source_specified' | 'commonly_useful' | 'custom';
  requirementLabel: string;
  status: 'available' | 'unavailable' | 'not_applicable';
  statusLabels: {
    available: string;
    unavailable: string;
    not_applicable: string;
  };
  onStatusChange: (status: 'available' | 'unavailable' | 'not_applicable') => void;
  obtainedFrom?: string;
  obtainedFromLabel?: string;
  onObtainedFromChange?: (value: string) => void;
  sourceIds?: string[];
  onRemove?: () => void;
  removeLabel?: string;
}

export interface InfoPanelProps {
  tone?: SemanticTone;
  title: string;
  headingLevel?: 'h2' | 'h3';
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export interface TooltipProps {
  triggerLabel: string;
  content: string;
  icon?: React.ReactNode;
}
```

### 5.10 Cross-Screen Component Usage Matrix

| Primitive (`components/ui/`) | Shell (`AccessibilityBar`, `EmergencyBanner`) | `IntakeBar` (Home) | `GuidanceView` | `DraftModal` | `CasesView` | `ChecklistView` | `DirectoryView` | `SourcesView` | `SettingsView` |
|---|---|---|---|---|---|---|---|---|---|
| `Button` | `112` CTA, Lang, Contrast, Scale, Bypass safety | Mic, Submit, Confirm/Edit speech, Starters | TTS controls, Save, Checklist, Copy script, Draft CTAs, Ask | Fill, Copy, Download `.txt`, Print, Retry, Official Portal | New Case, Edit, Save/Cancel, View Guidance, Docs, Archive, Add Step/Reminder, Wipe | Topic load, Add custom item | Emergency/Card `tel:`, Official Portal, Reset, Retry | Open Official Link, Reset, Retry | Voice test, Notification check, Wipe |
| `IconButton` | Clear session, Mobile menu toggle | — | — | Modal Close (`X`) | Step complete, Edit step, Delete step, Delete reminder | Remove custom row | — | — | — |
| `Card` | Sticky header, `EmergencyBanner` card | Main intake card, Guided Helper, Starters | Safety, Summary, Rights, Steps, Follow-up, Drafts, Contacts, Sources | Modal sheet, Fields-to-confirm box | Privacy banner, Case list cards, Detail workspace, Timeline/Reminders | Privacy banner, List rows, Custom form | Emergency strip, Recents, Filter card, Contact cards | Filter card, Source cards | Preferences card, Privacy & Wipe card |
| `PageHeader` | — | Home hero & purpose | Problem summary & controls | Modal heading + badge | My Cases header + actions | Documents header + progress | Directory header | Sources header | Settings header |
| `NavItem` | 6 primary nav destinations | — | — | — | — | — | — | — | — |
| `FormField` / `Input` / `Select` / `Textarea` | — | Location select, Problem textarea (`3000` max), 4 Helper fields | Follow-up input | 6 optional fields + editable draft textarea | Case search, Status select, New/Edit Case, 7 Timeline fields, 3 Reminder fields | Case select, Topic select, `obtained_from` row input, 2 custom fields | Search, Level select, Domain select | Search, Category, Jurisdiction, Domain selects | Default Jurisdiction & Mode selects |
| `Tabs` | — | — | 3 Response Modes | — | Active / Archived / All | — | 15 Category filter chips | — | Segmented Language, Scale, Contrast |
| `StatusBadge` | Emergency badge | Jurisdiction / Privacy pill | Verification summary badges, Jurisdiction/AI/PII pills | `REVIEWABLE DRAFT ONLY` | **All 7 `CaseStatus`** + Due reminder badges | `source_specified` vs `commonly_useful` vs `custom` | Level (`Central`/`State`/`District`) & Type | `Verified` vs `Needs Review`, Category, Amendment | Health AI Mode (`Gemini Live` / `Local KB`) |
| `AlertBanner` | Offline banner, `EmergencyBanner` alert | Non-govt disclaimer, Speech error, Lang notice | `safety_strip`, `safety_alert`, `uncertainty_notes`, `limitations` | Draft-only review warning, `[PLACEHOLDER]` alert, Copy error | Local-storage notice, Due reminders | Zero-upload guarantee | Emergency strip, Error notice | `verification_warning` callout | Unsupported TTS / Notification status |
| `Modal` / `ConfirmDialog` | — | — | — | Draft `Modal` + Overwrite `ConfirmDialog` | Delete Case / Step / Reminder / Wipe `ConfirmDialog`s | Replace-topic `ConfirmDialog` (if used) | — | — | Wipe All Local Data `ConfirmDialog` |
| `LoadingSkeleton` / `EmptyState` / `ErrorState` / `SuccessBanner` | — | `LoadingSkeleton` (submit), `ErrorState` (with `112` + Retry) | `LoadingSkeleton` (follow-up), `SuccessBanner` (Saved/Copied) | `LoadingSkeleton`, `ErrorState` (Retry), `SuccessBanner` (Copied) | `EmptyState` (no cases/match), `SuccessBanner` | `LoadingSkeleton`, `EmptyState` (blank case) | `LoadingSkeleton`, `EmptyState` (Reset), `ErrorState` | `LoadingSkeleton`, `EmptyState` (Reset), `ErrorState` | `SuccessBanner` (Wiped/Saved), Offline Health fallback |
| `SourceRefTag` | — | — | Rights & Steps `source_ids`, Sources list (`break-all`) | Draft `source_ids` & portal URL | Timeline `source_ids` | Checklist `source_ids` | Card `source_name` + `last_verified_at` | Official metadata & `break-all` link | — |
| `TimelineItem` | — | — | — | — | Case action tracker entries | — | — | — | — |
| `ChecklistRow` | — | — | — | — | — | Document readiness rows | — | — | — |
| `InfoPanel` | — | Supported issues & what happens next | Epistemic breakdown (verified vs conditional vs check locally) | Review-before-submit checklist | Browser-local unencrypted storage notice | No-upload preparation note | Verified UP/Central scope | Official metadata vs Haq summary | Stateless server + PII redaction scope |
| `Tooltip` | — | Helper field hints | Legal term & epistemic hints | `[PLACEHOLDER]` hint | Ref/Docket & notification hints | `PPO`/`UTR`/`Khatauni` hints | Central vs State coverage hint | `>180 days` / `amended` flag hint | Storage fallback hint |

### 5.11 Frontend Type & API Contract Parity (`frontend/src/types.ts` & `frontend/src/api/client.ts`)

Design-system components and screen views MUST bind directly to the canonical domain types in `frontend/src/types.ts` and `PROJECT.md § Interface Contracts`:
- **`NavTab`:** `'home' | 'cases' | 'documents' | 'directory' | 'sources' | 'settings'` — used by `NavItemProps.id` (`§5.2`).
- **`UILanguage` & `TextScale`:** `'hi' | 'en'` and `'normal' | 'large' | 'xlarge'` — synchronized to `<html lang>` and `html[data-text-scale]` (`§2.1`, `§3.1`).
- **`CaseStatus` & `TimelineProvenance`:** All 7 `CaseStatus` literals (`§5.5`) and 3 `TimelineProvenance` literals (`'haq_guidance' | 'citizen_entry' | 'official_source_verified'`, `§5.9`).
- **`ChecklistItem` & `CaseChecklistStateItem`:** `requirement_level`, `status`, and `source_ids: string[]` map directly to `ChecklistRowProps` (`requirementLevel`, `status`, `sourceIds?: string[]`).
- **`LegalSourceRef` & `LegalSourceDetail`:** `id`, `title`, `issuing_authority`, `jurisdiction` / `jurisdiction_code`, `last_verified_at`, `verification_warning`, and `official_url` back `SourceRefTagProps` (`break-all min-w-0 min-h-[44px]`) and `SourcesView` cards.
- **`DomainInfo` (`fetchDomainsRegistry()` in `frontend/src/api/client.ts`):** Normalized so every domain entry exposes `{ id, code, label_en, label_hi, name_en, name_hi }` per `PROJECT.md § Interface Contracts`, regardless of whether `/api/v1/domains` returns `code`/`name_*` or `id`/`label_*`.
