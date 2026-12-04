# Haq (हक़) — Comprehensive Indian Citizen Assistance & Legal Navigation Platform

**Haq** helps ordinary Indian citizens describe **any everyday problem** in simple Hindi, Hinglish, or English (by voice or text) and turns it into a source-grounded, step-by-step action workflow backed by official Indian statutes, government portals, and verified public-service contacts.

> **Important:** Haq is **not an AI lawyer**, law firm, court, or police authority. It explains verified public procedures, never guarantees legal outcomes, never displays fabricated AI confidence percentages, prioritizes immediate physical/child/financial safety, and refers users to qualified human support (DLSA / NALSA `15100`, Tele-Law, `181`, `1098`, `14567`, `1930`).

---

## Core Capabilities & Coverage (Domains A–J + Citizen Workspace)

- **A. Family & Personal Safety:** Domestic violence (`PWDVA 2005`, `181`, `1090`, One Stop Centre Lucknow), maintenance (`BNSS 2023 s.144`), child protection (`1098`), elderly parent welfare (`14567`, Senior Citizens Act 2007).
- **B. Police & Criminal Justice:** FIR / Zero FIR / e-FIR (`BNSS 2023 s.173`), lost documents (`UPCOP`), cyber & UPI fraud (`1930` / `cybercrime.gov.in`).
- **C. Government Schemes & Benefits:** UP SSPY pensions, ration cards (`fcs.up.gov.in`), Aadhaar (`1947`), PM-KISAN & PMAY.
- **D. Employment & Labour:** Unpaid salary & termination threats (`SAMADHAN` / `UP Labour`), EPFO (`EPFiGMS`), ESIC, workplace harassment (`POSH` / `SHe-Box`), e-Shram.
- **E. Land & Property:** Land records (`UP Bhulekh`), mutation / revenue cases (`UP RCCMS`), rent disputes.
- **F. Education:** School admission (`RTE 2009`), UP & NSP scholarships, university grievances (`UGC e-Samadhaan`).
- **G. Consumer & Financial:** Defective goods (`CPA 2019`, NCH `1915`, `e-Jagriti`), banking/loan disputes (`RBI CMS 14448`), insurance (`IRDAI Bima Bharosa`).
- **H. Public Services & Administration:** UP `e-District` certificates, electricity (`UPPCL 1912`), anti-corruption/bribery (`CVC` / `1076`), `Jan Sunwai 1076`, `CPGRAMS`, `UP RTI Online` vs `Central RTI`.
- **I. Health & Social Welfare:** Ayushman Bharat `PM-JAY (14555)`, disability certificates & `UDID (Swavlamban)`.
- **J. Open-Ended Problems & Multi-Issue Detection:** Detects combined problems separately and discloses unverified aspects honestly.
- **Citizen Workspace (Browser-Local Only):** **My Cases**, **Visual Action Timeline & Provenance**, **Documents & Evidence Checklist (no file uploads)**, **Smart Follow-Up Reminders**, **Official Source Explorer**, **3 Explanation Modes** (`Simple`, `Detailed`, `Quick Action`), and **Rule-Based Verification Badges**.

---

## Privacy & Storage Notice

- Haq does **not** store citizen chat conversations in any server database (`store: false` on Gemini calls; PII redaction before external AI calls; redacted access logs).
- Saved **My Cases**, checklists, reminders, and recently viewed services are kept **only in your device's browser** (`localStorage` with in-memory fallback). Browser storage is not hardware-encrypted; a two-step **Delete All Local Data** button is available in **My Cases** and **Settings**.

---

## Architecture & Docs

- [Part 6B Frontend Project Understanding](./docs/HAQ_PART6_FRONTEND_PROJECT_UNDERSTANDING.md)
- [Part 6B Jurisdiction & All-India Location UX](./docs/HAQ_PART6_JURISDICTION_UX.md)
- [Part 6B Multilingual UX](./docs/HAQ_PART6_MULTILINGUAL_UX.md)
- [Part 6B Voice & Typing Fallback UX](./docs/HAQ_PART6_VOICE_UX.md)
- [Part 6B Low-Bandwidth & Caching UX](./docs/HAQ_PART6_LOW_BANDWIDTH_UX.md)
- [Part 6B Accessibility & Responsive Audit](./docs/HAQ_PART6_ACCESSIBILITY_AUDIT.md)
- [Part 6B Coverage Presentation](./docs/HAQ_PART6_COVERAGE_PRESENTATION.md)
- [Part 6B Frontend Test Report](./docs/HAQ_PART6_FRONTEND_TEST_REPORT.md)
- [Part 6A Expansion & Production Readiness Understanding](./docs/HAQ_PART6_PROJECT_UNDERSTANDING.md)
- [Part 6A All-India Jurisdiction & State Coverage](./docs/HAQ_PART6_STATE_COVERAGE.md)
- [Part 6A Security Audit & Risk Register](./docs/HAQ_PART6_SECURITY_AUDIT.md)
- [Part 6A Deployment & Rollback Guide](./docs/HAQ_PART6_DEPLOYMENT_GUIDE.md)
- [Part 6A Backend Test Report](./docs/HAQ_PART6_BACKEND_TEST_REPORT.md)
- [Part 5B Frontend Project Understanding](./docs/HAQ_PART5_FRONTEND_PROJECT_UNDERSTANDING.md)
- [Part 5B My Cases UX](./docs/HAQ_PART5_MY_CASES_UX.md)
- [Part 5B Action Centre UX](./docs/HAQ_PART5_ACTION_CENTRE_UX.md)
- [Part 5B Document Centre UX](./docs/HAQ_PART5_DOCUMENT_CENTRE_UX.md)
- [Part 5B Draft Workspace UX](./docs/HAQ_PART5_DRAFT_WORKSPACE_UX.md)
- [Part 5B Scheme Discovery UX](./docs/HAQ_PART5_SCHEME_DISCOVERY_UX.md)
- [Part 5B Frontend Test Report](./docs/HAQ_PART5_FRONTEND_TEST_REPORT.md)
- [Part 5A Backend Test Report](./docs/HAQ_PART5_BACKEND_TEST_REPORT.md)
- [Part 4A Decision Engine & Reasoning](./docs/HAQ_PART4_DECISION_ENGINE.md)
- [Part 3B Project Understanding](./docs/HAQ_PART3_FRONTEND_PROJECT_UNDERSTANDING.md)
- [Part 3B Research UX](./docs/HAQ_PART3_RESEARCH_UX.md)
- [Part 3B Source & Evidence Presentation](./docs/HAQ_PART3_SOURCE_PRESENTATION.md)
- [Part 3B Frontend Implementation](./docs/HAQ_PART3_FRONTEND_IMPLEMENTATION.md)
- [Part 3B Frontend Test Report](./docs/HAQ_PART3_FRONTEND_TEST_REPORT.md)
- [Part 3A Retrieval Architecture](./docs/HAQ_PART3_RETRIEVAL_ARCHITECTURE.md)
- [Part 3A Evidence & Citations](./docs/HAQ_PART3_EVIDENCE_AND_CITATIONS.md)
- [Part 3A Backend Test Report](./docs/HAQ_PART3_BACKEND_TEST_REPORT.md)
- [Part 2B Knowledge Admin Dashboard Guide](./docs/HAQ_PART2_ADMIN_DASHBOARD.md)
- [Part 2B Frontend Audit](./docs/HAQ_PART2_FRONTEND_AUDIT.md)
- [Part 2B Frontend Implementation](./docs/HAQ_PART2_FRONTEND_IMPLEMENTATION.md)
- [Part 2B Frontend Test Report](./docs/HAQ_PART2_FRONTEND_TEST_REPORT.md)
- [Part 2A Backend Audit](./docs/HAQ_PART2_BACKEND_AUDIT.md)
- [Part 2A Ingestion Architecture](./docs/HAQ_PART2_INGESTION_ARCHITECTURE.md)
- [Part 2A Source Registry](./docs/HAQ_PART2_SOURCE_REGISTRY.md)
- [Part 2A Document Versioning](./docs/HAQ_PART2_DOCUMENT_VERSIONING.md)
- [Part 2A Backend Test Report](./docs/HAQ_PART2_BACKEND_TEST_REPORT.md)
- [Part 1B Universal Frontend Audit](./docs/HAQ_PART1_FRONTEND_AUDIT.md)
- [Part 1B Universal Frontend Implementation](./docs/HAQ_PART1_FRONTEND_IMPLEMENTATION.md)
- [Part 1A Universal Backend Architecture](./docs/HAQ_PART1_BACKEND_ARCHITECTURE.md)
- [Prompt 4 UI/UX Audit](./docs/UIUX_AUDIT.md)
- [Prompt 4 Indian Public-Service Design System](./docs/DESIGN_SYSTEM.md)
- [Prompt 4 UI/UX Implementation Report](./docs/UIUX_IMPLEMENTATION_REPORT.md)
- [Prompt 4 Browser Validation & Test Report](./docs/UIUX_TEST_REPORT.md)
- [Prompt 3 Audit & Bug Fix Report](./docs/PROMPT3_AUDIT_REPORT.md)
- [Prompt 3 Features & Upgrades](./docs/PROMPT3_FEATURES.md)
- [Prompt 3 Verification & Test Report](./docs/PROMPT3_TEST_REPORT.md)
- [Platform Overview & Changelog](./docs/PLATFORM_OVERVIEW_AND_CHANGELOG.md)
- [Universal Knowledge Architecture (v3)](./docs/UNIVERSAL_KNOWLEDGE_ARCHITECTURE.md)
- [Source Ingestion Strategy](./docs/SOURCE_INGESTION_STRATEGY.md)
- [Knowledge Coverage Report](./docs/KNOWLEDGE_COVERAGE_REPORT.md)
- [Retrieval Evaluation Report](./docs/RETRIEVAL_EVALUATION.md)
- [Universal Knowledge Migration Guide](./docs/UNIVERSAL_KNOWLEDGE_MIGRATION.md)
- [REST API Reference](./docs/API_REFERENCE.md)
- [Revised PRD (v2)](./docs/PRD_V2.md)
- [Architecture v2](./docs/ARCHITECTURE_V2.md)

---

## Quick Start

1. **Configure environment (optional for local fallback mode):**
   ```bash
   cp .env.example .env
   # Add GEMINI_API_KEY (optional GEMINI_FALLBACK_MODEL and DATABASE_URL for pgvector)
   ```
2. **Install dependencies:**
   ```bash
   npm run install:all
   ```
3. **Run automated unit/integration test suite (`70` tests across 15 suites):**
   ```bash
   npm test
   ```
4. **Run real-browser CDP & API end-to-end suite (`12` specs across `360px`–`1440px` EN & HI + Admin `/admin` + Action Centre + Part 6B + Firebase Hosting):**
   ```bash
   npm run build:frontend
   node tests/e2e/run.mjs
   ```
5. **Start backend and frontend (two terminals):**
   ```bash
   npm run dev:backend   # http://localhost:4000
   npm run dev:frontend  # http://localhost:5173
   ```
6. **Build production PWA served directly by Express:**
   ```bash
   npm run build:frontend
   npm start
   ```
7. **Optional — Ingest curated sources into PostgreSQL + `pgvector`:**
   ```bash
   npm run ingest
   ```

---

## Known Limitations

- Verified state-specific procedures cover **Uttar Pradesh (Lucknow)** alongside **Central Government** rules; other states transparently display unverified status instead of fabricating state portals.
- Curated legal datasets require periodic legal review by qualified Indian legal professionals before broad public rollout.
- Browser Web Speech STT/TTS availability depends on browser/device support (`frontend/src/speech/adapter.ts` is structured for future BHASHINI integration), and browser notifications operate only in active sessions without background push.
