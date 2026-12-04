# HAQ 2.0 Part 6B — Accessibility & Responsive Mobile Audit

## Objective
Audit and harden keyboard navigation, skip links, font scaling, high-contrast support, landmark/heading hierarchy, and responsive layout across phone, tablet, and desktop widths used across India.

## Audit Scope & Findings Fixed
1. **Top Utility Strip Skip-Link Wrapping Fix (`frontend/src/components/AccessibilityBar.tsx`)**:
   - **Finding**: During live Chromium testing on `http://localhost:4021` at `A+` (`Large` text scale) and `768px` width, the top utility bar's fixed `h-[34px]` constraint and un-guarded `"Skip to main content"` link allowed multi-line text wrapping and top-edge clipping.
   - **Fix**: Replaced fixed height `h-[34px]` with `min-h-[34px] py-1 flex-wrap`, added `whitespace-nowrap` to `#main-content` skip link, and marked the right utility group `shrink-0`.
   - **Re-Verification (`http://localhost:4023`)**: Confirmed `"Skip to main content"` stays single-line (`height: 22.5px`) inside the strip at both `1280px` (`y: 10.75 >= 5`) and `768px` (`y: 32 >= 5`) with zero clipping and `0` horizontal overflow.

2. **Text Scaling, Contrast & Focus Preservation**:
   - `A+` / `A` / `A-` text scaling updates `data-text-scale` smoothly without altering baseline proportions on English/Hindi toggles.
   - High Contrast mode (`Contrast`) toggles high-contrast tokens across all surfaces, badges, forms, and action buttons.
   - Touch targets (`min-h-[44px]`), dialog focus traps (`DraftModal`, `SourcesView` Inspect Details), and ARIA live/alert regions (`AlertBanner`) work without uncaught errors.

3. **Multi-Viewport Zero-Overflow Audit (`360px, 390px, 430px, 768px, 1024px, 1366px, 1440px`)**:
   - Audited Home, My Cases, Documents, Services, Help & Sources (`Coverage & Languages`), and Settings across all 7 widths in both automated CDP E2E tests and live Chromium sessions.
   - Verified `0` overflowing elements (`scrollWidth <= clientWidth`) across all tested views and clean mobile navigation drawer (`#haq-mobile-nav`) + sticky bottom bar (`360px`/`390px`).

## Remaining Accessibility Note
- Browser-hosted Web Speech API requires network/microphone access on supporting browsers; Haq keeps keyboard-accessible typed input primary so no citizen is blocked by voice availability.
