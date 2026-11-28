# HAQ 2.0 — Part 3A Retrieval Evaluation Report

**Module:** `backend/src/retrieval/evaluator.js` (`createRetrievalEvaluator()`, `EVALUATION_DATASET`)  
**API Endpoint:** `GET /api/v1/retrieval/evaluate`  
**Methodology:** Deterministic evaluation against 12 representative citizen query benchmarks (`k = 5`) running offline with `HAQ_DISABLE_LIVE_AI=true` (local hybrid index + universal registry).

---

## 1. Aggregate Measured Metrics (`k = 5`)

| Metric | Measured Value | Notes |
|---|---:|---|
| `total_queries` | 12 | Central, UP, Maharashtra, Employment, Education, Property, Public Services, Consumer, BNSS/IPC, Hindi, Hinglish, Multi-issue |
| `mean_relevance` | `0.7082` | Weighted keyword + semantic + authority + jurisdiction + freshness top-1 score |
| `recall_at_k` | `0.9167` | Fraction of expected statutory/portal concepts retrieved in top 5 |
| `precision_at_k` | `0.7667` | Fraction of top-5 retrieved docs relevant to query keywords |
| `mrr` | `1.0000` | Every benchmark query placed a relevant source at rank 1 |
| `jurisdiction_accuracy` | `1.0000` | Zero wrong-state sources ranked in allowed target sets |
| `mean_authority_score` | `0.9020` | Strong preference for primary legal statutes & official portals |
| `mean_freshness_score` | `1.0000` | All retrieved active baseline sources verified within 90 days |
| `citation_correctness` | `1.0000` | Zero invalid/fabricated citations emitted |
| `unsupported_claim_rate` | `0.0000` | No cited document IDs outside retrieved set |
| `retrieval_failure_rate` | `0.0000` | Zero queries returned empty evidence |

---

## 2. Per-Case Benchmark Breakdown

| Benchmark ID | Category | Top Score | Recall@5 | Precision@5 | MRR | Juris. OK | Citations Valid |
|---|---|---:|---:|---:|---:|---|---|
| `EVAL-01-CENTRAL-RTI` | `legal_public_service` | `0.9647` | `1.0000` | `1.0000` | `1` | Yes | Yes |
| `EVAL-02-UP-PENSION` | `uttar_pradesh_welfare` | `0.8439` | `1.0000` | `1.0000` | `1` | Yes | Yes |
| `EVAL-03-EMPLOY-SEMANTIC` | `employment_semantic` | `0.7278` | `1.0000` | `1.0000` | `1` | Yes | Yes |
| `EVAL-04-CONSUMER` | `consumer_protection` | `0.7495` | `1.0000` | `1.0000` | `1` | Yes | Yes |
| `EVAL-05-LEGAL-BNSS` | `legal_transition` | `0.9205` | `1.0000` | `0.4000` | `1` | Yes | Yes |
| `EVAL-06-EDUCATION-SCHOLARSHIP` | `education_welfare` | `0.4948` | `0.6667` | `0.8000` | `1` | Yes | Yes |
| `EVAL-07-PROPERTY-TENANCY` | `property_tenancy` | `0.5958` | `1.0000` | `0.8000` | `1` | Yes | Yes |
| `EVAL-08-MULTI-ISSUE` | `multi_issue_cyber_bank` | `0.4070` | `1.0000` | `0.4000` | `1` | Yes | Yes |
| `EVAL-09-HINDI-DEVANAGARI` | `hindi_query` | `0.7138` | `1.0000` | `1.0000` | `1` | Yes | Yes |
| `EVAL-10-HINGLISH` | `hinglish_query` | `0.5930` | `0.6667` | `0.2000` | `1` | Yes | Yes |
| `EVAL-11-OTHER-STATE-MH` | `multi_state_jurisdiction` | `0.6344` | `0.6667` | `0.6000` | `1` | Yes | Yes |
| `EVAL-12-PUBLIC-SERVICE-CERT` | `public_services` | `0.8529` | `1.0000` | `1.0000` | `1` | Yes | Yes |

---

## 3. Interpretation & Honest Limitations

- Hinglish (`EVAL-10-HINGLISH`: precision `0.2000`, recall `0.6667`) and non-UP state queries (`EVAL-11-OTHER-STATE-MH`: recall `0.6667`) perform adequately on rank 1 (`mrr = 1`) via Central legal sources, but multi-state depth requires ingesting state-specific acts/portals via Part 2A collectors and enabling dense neural embeddings (`gemini-embedding-001` with `pgvector`).
- These metrics measure deterministic local hybrid retrieval against curated synthetic benchmarks—not live external web retrieval precision.
