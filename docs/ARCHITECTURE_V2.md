# Haq (हक़) — Architecture v2

## What Changed From v1 (Prompt 1)

| Area | v1 (Prompt 1 MVP) | v2 (Prompt 2 Platform) |
|---|---|---|
| **Domain coverage** | 3 scenarios (pension, DV, consumer) + BNSS police | Extensible domains A–I + open-ended J via file-driven `registry/domains.json` and auto-loaded `sources/*.json` |
| **Understanding** | Single-label keyword classifier | Hybrid `understanding/engine.js`: multilingual deterministic multi-issue extractor + Gemini `understandProblem` (`gemini-3.5-flash-lite`) + follow-up intent detection |
| **Safety router** | Immediate physical danger / DV (`112`, `181`, `1090`) | Adds child emergency (`1098`), elderly distress (`14567`), and active UPI/cyber fraud freeze alert (`1930`) |
| **Workflow output** | Single-topic workflow steps | Multi-issue breakdown cards (`detected_issues`), universal 10-part structure, uncertainty notes, follow-up refinement |
| **AI layer** | Single `generateGroundedGuidance` call | Two-stage structured JSON calls (`understandProblem` + `generateGroundedGuidance`), `store: false`, fast failover + retry, in-memory aggregate token metrics |
| **Drafting** | 5 templates | 10 templates with mandatory `fields_to_confirm` confirmation checklist and `[PLACEHOLDER]` safety |
| **Directory & DB** | Basic contacts list, narrow SQL `CHECK` enum | `knowledge_domains` FK table, rich directory metadata (`level`, `domains`, `source_name`), `?q=` & `?domain=` search API + UI modal |
| **Frontend UX** | Single-shot form | Multi-turn context, in-place follow-up bar (simpler / summary / step help), language-preserved re-explain, searchable Directory Modal |

## Pipeline Flow

```text
Citizen (Voice / Text: HI / Hinglish / EN)
  │
  ▼
Frontend PWA (Web Speech API adapter + Confirm Transcript + AccessibilityBar)
  │  POST /api/v1/guide (stateless session_context + action_intent)
  ▼
1. Redacted Logger (method/path/status/ms only — zero body/PII logging)
  │
  ▼
2. PII Redactor (Aadhaar, PAN, IFSC, Bank A/C, OTP, Phone -> [REDACTED_*])
  │
  ▼
3. Deterministic Multilingual Safety Router (BEFORE AI Q&A)
   ├── Immediate danger / DV / self-harm -> Fixed Emergency Card (112, 181, 1090)
   ├── Child danger / missing child       -> Fixed Child Safety Card (1098, 112)
   └── Active UPI / cyber fraud / elderly -> Urgent alert banner attached + workflow continues
  │
  ▼
4. Multi-Issue Understanding Engine (backend/src/understanding/engine.js)
   ├── Extracts multiple issues, facts, follow-up intent, and draft suggestions
   └── Merges deterministic extractors with Gemini fast structured analysis (when live)
  │
  ▼
5. Jurisdiction Resolver (Central / Uttar Pradesh-Lucknow / Unverified State)
  │
  ▼
6. Hybrid Legal RAG Retriever & Smart Directory (backend/src/rag/store.js)
   ├── Auto-loads legal-knowledge/sources/*.json + registry/{domains,states}.json
   └── PostgreSQL + pgvector HNSW + tsvector (when DATABASE_URL set) or local JSON ranking
  │
  ▼
7. Grounded Generation (Gemini Interactions API `store: false` -> Local Multi-Issue Composer failover)
  │
  ▼
8. Independent Citation & Policy Validator (backend/src/rag/validator.js)
   └── Verifies every `source_id`, strips outcome guarantees, enforces non-lawyer disclaimer
```
