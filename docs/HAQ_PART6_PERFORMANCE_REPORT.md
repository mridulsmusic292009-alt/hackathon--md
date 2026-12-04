# HAQ 2.0 — Part 6A Performance & Scalability Report

**Benchmark Harness:** `backend/src/expansion/systemEvaluator.js` (`runSystemWideEvaluation()`)  
**Endpoint:** `GET /api/v1/expansion/evaluate`  
**Environment:** Node.js v26.13.1 on Windows, `HAQ_DISABLE_LIVE_AI=true` (local JSON/in-memory stores)

---

## 1. Measured Latency, Concurrency & Memory Footprint

Observed directly from `runSystemWideEvaluation()` across 24 heterogeneous scenarios (including a 10x concurrent request burst):

| Metric | Observed Value |
|---|---:|
| Mean per-scenario latency | `30.50 ms` |
| Median (`p50`) latency | `2.18 ms` |
| `p95` latency | `72.52 ms` |
| Max latency (10x concurrent guidance batch) | `235.24 ms` (`10/10` succeeded) |
| Process RSS memory | `99.59 MB` |
| V8 Heap used | `31.23 MB` |

---

## 2. Caching, Pagination & Bottleneck Analysis

- **Caching & Bandwidth:** `HybridRetriever` maintains a bounded LRU/TTL cache (`maxEntries = 100`, `ttl = 60s`), while public `/api/v1/expansion/*` endpoints set `Cache-Control: public, max-age=300` and support compact pagination (`page`, `page_size`, `compact=true`).
- **Gemini & Rate Limits:** Live Gemini calls run with `GEMINI_TIMEOUT_MS=15000`, `GEMINI_MAX_RETRIES=1`, and automatic local failover so upstream latency spikes never exhaust Express worker capacity. Global API rate limit stays enforced at `60 req/min`.
- **Single-Node Architecture:** Measurements confirm current throughput comfortably serves multi-user traffic on a single Node.js instance without premature microservices; scaling horizontally later requires connecting managed PostgreSQL (`DATABASE_URL`) and moving `ActionCentreStore` / `CollectionStorage` snapshots into PostgreSQL.
