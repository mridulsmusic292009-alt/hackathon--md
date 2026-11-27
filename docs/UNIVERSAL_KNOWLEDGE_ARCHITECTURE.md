# Haq (हक़) — Universal Knowledge Architecture (v3)

**Last Updated:** 2026-11-28  
**Scope:** Backend Knowledge Infrastructure, Universal Source Registry, Hybrid RAG Pipeline, External Discovery, and Safety/Legal Reliability Guarantees.

---

## 1. Repository Audit: Where Topic-Pack Dependencies Existed

Before this evolution, Haq's knowledge architecture had five topic-pack coupling points:

| Layer | File | Previous Dependency | Transition Status |
|---|---|---|---|
| **Domain Registry** | `legal-knowledge/registry/domains.json` | Defined 10 groups (`A–J`: `family_safety` through `general_other`) with aliases (`pension`, `women_safety`, `consumer`, `police`, `rti`, `legal_aid`, `grievance`). | **Retained** as non-restrictive taxonomy metadata; no longer bounds retrieval. |
| **Understanding Engine** | `backend/src/understanding/engine.js` | `ISSUE_DETECTORS` (25 regex rules) + `OTHER_STATES` (19 states) + `resolveJurisdiction` gated unknown topics into `general_other`. | **Upgraded**: added `extractOpenEndedQueryProfile` (entities, dates, 20+ open-ended subjects, 9 Indian scripts) and full Central + 28 States + 8 UTs resolution via `jurisdictions_india.json`. |
| **Gemini Schema & Prompt** | `backend/src/ai/gemini.js` | `UNDERSTANDING_JSON_SCHEMA` enforced a strict 10-value `enum` on `issues[].domain`. | **Removed `enum` lock**; updated system instructions for open-ended queries, `HISTORICAL_CONTEXT` (BNS/BNSS/BSA 1 July 2024), and `DISCOVERED_OFFICIAL_SOURCES`. |
| **RAG Store** | `backend/src/rag/store.js` | `retrieveSources()` only searched the 41 records in `sources/central.json` and `sources/uttar_pradesh.json`, boosted by hardcoded `domainSet` checks. | **Preserved** for baseline compatibility (`sources_count: 41`) and bridged via `getSourceById` & opt-in `listSources({ includeUniversal: true })` to the Universal Registry. |
| **Fallback / Composer** | `backend/src/workflows/fallback.js` | `SUB_ISSUE_PLAYBOOKS` (25 playbooks) handled known issues; everything else fell into a generic Domain J `insufficient_sources` stub. | **Upgraded**: Step 4 now dynamically composes `guidance_ready` workflows from `retrieveUniversalKnowledge()` results, and Step 3 enriches playbooks with top-scoring universal statutes/portals. |
| **Frontend (`frontend/`)** | `frontend/src/components/IntakeBar.tsx`, `HomeInfo.tsx` | Category tiles (`TOPICS` / `CATEGORIES`) are optional prompt-starter shortcuts; textarea already accepts any open-ended text. | **Not modified** (backend-only scope; existing API contract preserved). |

---

## 2. Universal Knowledge Pipeline (v3)

```mermaid
flowchart TD
    Q["Citizen Query (HI / Hinglish / EN / Regional Scripts)"] --> P["1. PII Redactor (redactPII)"]
    P --> S["2. Deterministic Safety Router (112 / 181 / 1090 / 1098 / 1930 / 14567)"]
    S -->|Immediate Danger| E["Fixed Verified Emergency Card (Zero AI Delay)"]
    S -->|Normal / Urgent| U["3. Open-Ended Understanding + Jurisdiction Resolver (Central + 28 States + 8 UTs)"]
    U --> R["4. Universal Hybrid RAG (BM25 + Semantic/Trigram + Authority + Jurisdiction + Freshness)"]
    R --> H["5. Historical/Superseded Check (IPC/CrPC/IEA -> BNS/BNSS/BSA 2024 & e-Daakhil -> e-Jagriti)"]
    H --> C["6. Conflict & Staleness Check"]
    C -->|Sufficient Grounded Evidence| G["7. Grounded Generation (Gemini store:false / Dynamic Universal Composer)"]
    C -->|Unverified State or Low Relevance| D["8. External Official Discovery (.gov.in/.nic.in, labelled discovered_unverified)"]
    D --> G
    G --> V["9. Independent Citation & Policy Validator (validator.js)"]
    V --> O["10. Response + Verification Summary + Passage Citations + Limitations"]
```

---

## 3. Universal Source Registry Schema

Implemented in `backend/src/knowledge/registry.js` (`UniversalSourceSchema`) and persisted in PostgreSQL (`universal_sources`, `source_versions`, `ingestion_jobs`, `source_conflicts` in `legal-knowledge/db/schema.sql`), every record tracks all 16 required fields:

1. `source_id` (`SRC-*`)
2. `source_name`
3. `official_url` (validated HTTPS official URL)
4. `issuing_authority`
5. `government_level` (`central` | `state` | `ut` | `district` | `local` | `court_tribunal`)
6. `state` and `district` (nullable, plus canonical `jurisdiction_code`)
7. `subjects` (multi-tag array) and `doc_type` (`act`, `rule`, `notification`, `circular`, `scheme`, `portal_guide`, `judgment`)
8. `publication_date`
9. `effective_date`
10. `last_checked_at`
11. `last_updated_at`
12. `authority_level` (`primary_statute`, `subordinate_legislation`, `official_notification`, `regulator_guideline`, `official_portal`, `framework_and_civil`, `administrative_guidance`, `historical_statute`, `historical_portal`, `external_discovered`)
13. `verification_status` (`verified`, `legal_reviewed`, `ingested_unverified`, `discovered_unverified`, `draft`)
14. `retrieval_status` (`active`, `historical_reference_only`, `paused`, `failed`)
15. `document_version` + `version_history[]` (SHA-256 `content_hash` snapshots)
16. `active_status` (`active`, `amended`, `superseded`, `repealed`) + `superseded_by_id` + `historical_relevance_note`

---

## 4. Hybrid Ranking & Grounding Rules

`backend/src/knowledge/retriever.js` ranks active, verified records using a weighted composite score:

$$\text{Score} = 0.45 \cdot \text{BM25} + 0.25 \cdot \text{Semantic} + \text{scale} \cdot (0.15 \cdot \text{Authority} + 0.10 \cdot \text{Jurisdiction} + 0.05 \cdot \text{Freshness}) + \text{SubjectBoost} + \text{TransitionBoost}$$

Where `scale = min(1, (0.65 * BM25 + 0.35 * Semantic) * 2.5)` ensures generic words in unrelated queries never clear the relevance threshold on metadata weights alone.

**Hard Grounding Invariants:**
- `validator.js` strips any `SRC-*` ID not present in verified retrieved sources, and excludes `superseded`, `repealed`, `ingested_unverified`, and `discovered_unverified` records from verified `sources[]`.
- Superseded statutes appear in `superseded_notices[]` with transition explanations (e.g., IPC 420 -> BNS 318, CrPC 154 -> BNSS 173, IEA 65B -> BSA 63 from 1 July 2024).
- External discoveries appear in `discovered_sources[]` with `verification_status: 'discovered_unverified'`.
- Deterministic emergency routing (`112`, `181`, `1090`, `1098`, `1930`, `14567`) and PII redaction (`redactPII`) remain unchanged and execute prior to Gemini or discovery calls.
