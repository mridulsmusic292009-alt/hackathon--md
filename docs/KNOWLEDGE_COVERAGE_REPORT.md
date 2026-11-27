# Haq (हक़) — Knowledge Coverage Report

**Last Updated:** 2026-11-28  
**Live Dashboard Endpoint:** `GET /api/v1/knowledge/coverage`  
**Jurisdiction Registry:** `legal-knowledge/registry/jurisdictions_india.json`

---

## 1. Honest Coverage Summary

Haq tracks **37 canonical national/state/UT jurisdictions** (1 Central Government + 28 States + 8 Union Territories) plus **5 local institutional tiers** (`district`, `municipal`, `panchayat`, `court_tribunal`, `public_authority`).

**Strict Transparency Principle:** Adding a state or UT to `jurisdictions_india.json` does **not** mark its state-level schemes or portals as verified. Only jurisdictions whose sources have been curated and verified carry `state_verified: true`.

| Tier | Tracked | State-Verified Packs | Coverage Behaviour |
|---|---|---|---|
| **Central Government (`IN-CENTRAL`)** | 1 | 1 (`verified_pack`) | **49 verified active records** across `central.json` (27) + `sources_index.json` (22), plus **4 historical superseded records** (`SRC-HIST-*`). Applies All-India for Central statutes, schemes, and portals. |
| **Uttar Pradesh (`IN-UP` + `IN-UP-LKO`)** | 1 State + 1 Priority District | 1 (`verified_pack`) | **14 verified active records** covering SSPY pension, Jan Sunwai/IGRS `1076`, UP RTI Online, `1090`/Sakhi OSC, DLSA Lucknow, UP Labour, UP Bhulekh, UP RCCMS, UP e-District, UPPCL `1912`, UP Scholarship, UP FCS, UP Police/UPCOP, and District Consumer Commission Lucknow. |
| **Other 27 Indian States** | 27 | 0 (`central_applicable_state_unverified`) | Central laws/portals (BNSS, BNS, BSA, CPA 2019, RBI CMS, Passport, Income Tax, GST, Parivahan, ECI, RERA framework, NI s.138, eCourts, NALSA `15100`) apply and return `guidance_ready` with a local-confirmation note. State-specific welfare/revenue schemes return `unverified_jurisdiction` plus the state's official `.gov.in` gateway tagged `discovered_unverified`. |
| **8 Union Territories** | 8 (`IN-AN`, `IN-CH`, `IN-DD`, `IN-DL`, `IN-JK`, `IN-LA`, `IN-LD`, `IN-PY`) | 0 (`central_applicable_state_unverified`) | Same transparent split: Central frameworks resolve cleanly; UT-specific schemes disclose unverified status and link the official UT portal (`discovered_unverified`). |
| **Local Bodies (District, Municipal, Panchayat, Courts)** | 5 tiers | Partial (`IN-UP-LKO` + general statutory procedures) | Covered via `SRC-UNI-PANCHAYAT-RURAL` (`egramswaraj.gov.in`), `SRC-UNI-MUNICIPAL-URBAN` (`crsorgi.gov.in` / RBD Act 1969), `SRC-UNI-ECOURTS-LOK-ADALAT` (`services.ecourts.gov.in`), and `IN-UP-LKO` district records. |

---

## 2. Corpus Inventory Breakdown

- **Total Registry Sources:** `67`
  - Curated Baseline (`central.json` + `uttar_pradesh.json`): `41` (`verified`, `active`)
  - Curated Universal Corpus (`sources_index.json`): `22` (`verified`, `active`)
  - Historical / Superseded Corpus (`historical_sources.json`): `4` (`superseded` / `repealed`, `historical_reference_only`)
- **Public-Service Directory (`contacts.json`):** `29` verified contacts/helplines (`112`, `181`, `1090`, `1098`, `1930`, `14567`, `15100`, `1915`, `14448`, `14555`, `1947`, `1912`, `1076`, etc.).
- **Registered Ingestion Feeds (`feeds.json`):** `7` feeds across Tiers A–D.

---

## 3. Internal Coverage Dashboard (`/api/v1/knowledge/coverage`)

The live coverage endpoint computes real-time operational health without storing citizen PII:

- `summary.available_sources` — total sources across curated, historical, and runtime-ingested records.
- `summary.indexed_documents` — active searchable documents (`active` / `amended`).
- `summary.verified_sources` — human-reviewed verified active sources.
- `summary.historical_superseded_documents` — retained repealed/superseded records (`SRC-HIST-*` and runtime supersessions).
- `summary.sources_awaiting_verification` — `ingested_unverified`, `discovered_unverified`, or `draft` items pending legal review.
- `summary.outdated_documents` — sources whose `last_checked_at` is >180 days old (`outdated_source_ids[]`).
- `summary.failed_ingestion_jobs` — count of `failed_*` sync runs from `ingestion.js`.
- `summary.active_conflicts` — unresolved source conflicts (`needs_review`).
- `summary.unsupported_jurisdictions_count` — states/UTs without verified state packs (`35`).
- `summary.retrieval_failures_count` — anonymized counter of low-confidence/unindexed queries (`retrieval_failures.by_jurisdiction` + subject tags only, zero user text).
- `summary.last_successful_sync` — ISO timestamp of last completed feed sync.
