# HAQ 2.0 — Part 4A Reasoning Architecture

**Modules (`backend/src/reasoning/`):** `situationAnalysis.js`, `jurisdictionEngine.js`, `evidenceReasoning.js`, `decisionEngine.js`, `clarificationEngine.js`, `reliabilityEngine.js`  
**Orchestrator Integration:** `backend/src/workflows/orchestrator.js`, `backend/src/rag/validator.js`, `backend/src/routes/api.js`

---

## 1. End-to-End Processing Flow

Part 4A wraps Part 1 query understanding, Part 2 curated/collected knowledge, and Part 3 hybrid evidence inside a reliable 7-stage reasoning pipeline:

```
Citizen Message
 -> Pre-AI PII Redaction & Deterministic Safety Router (Stage 1-2)
 -> Universal Query Understanding & Knowledge Retrieval/Evidence (Part 1-3)
 -> Grounded Generation / Failover (Gemini Structured Output or Verified Fallback)
 -> analyzeCitizenSituation()          (What happened, actors, goals, connected issues)
 -> evaluateJurisdictionApplicability() (9 authority tiers, applicable vs inapplicable docs)
 -> reasonOverEvidence()                (Claim->evidence map, 6 binding tiers, reject unsupported)
 -> generateTargetedClarifications()    (Stateless multi-turn re-eval, no PII/OTP requests)
 -> buildReliableDecision()             (8-part action plan & named authorities)
 -> assessReliability()                 (8 qualitative factors -> 5 non-percentage outcomes)
 -> enforceSafetyAndRoleGuard()         (Immutable emergency routing + non-lawyer disclaimer)
```

---

## 2. Gemini Integration & Determinism

- Uses existing official `@google/genai` adapter (`backend/src/ai/gemini.js`) exclusively (zero third-party routing libraries added).
- Server-side `GEMINI_API_KEY`, bounded timeouts (`GEMINI_TIMEOUT_MS`), bounded retries (`GEMINI_MAX_RETRIES`), Zod validation (`validateAndGroundGuidance`), and automatic local failover remain intact.
- Deterministic safety detection, citation filtering, and reliability grading operate independently of LLM outputs.
