# HAQ 2.0 — Part 3A Retrieval Architecture

**Modules (`backend/src/retrieval/`):** `contracts.js`, `planner.js`, `hybridSearch.js`, `passageRetriever.js`, `evidenceEngine.js`, `externalResearch.js`, `evaluator.js`  
**Orchestration Integration:** `backend/src/orchestration/universalOrchestrator.js`

---

## 1. End-to-End Processing Pipeline

Part 3A executes inside the existing `orchestrateKnowledgeRetrieval()` flow without introducing a competing orchestrator:

```
User Query -> PII Redaction -> Deterministic Safety Router -> QueryUnderstanding (Part 1)
  -> RetrievalPlanner (Sub-queries + Metadata Filters)
  -> HybridRetriever (Keyword BM25+Exact + Semantic Vector/Concept + Metadata Filter + Rerank + Cache + Pagination)
  -> DocumentRetriever & PassageRetriever (Sections + PDF Page Refs + Surrounding Context)
  -> CitationBuilder & EvidenceValidator (16-field Evidence + Prompt-Injection Sanitization + Dedup)
  -> Contradiction & Freshness Analyzer
  -> ExternalResearchProvider (Bounded Concurrency + SSRF/Robots Guards + Honest Status)
  -> Grounded Gemini / Fallback Generation
```

---

## 2. Part 2 -> Part 3 Storage Bridge

- `getDefaultCollectionStorage()` (`backend/src/collection/storage.js`) provides a shared singleton used by both `/api/v1/admin/collection/*` (`adminCollection.js`) and `collectedDocumentsProvider` (`backend/src/knowledge/providers.js`) plus `getCombinedRetrievalCorpus()` (`hybridSearch.js`).
- Newly collected Part 2A documents retain `verification_status: 'awaiting_review'` and are never automatically promoted to `'verified'`.

---

## 3. Contracts (`contracts.js`)

All 12 required modular interfaces are validated at creation time:
`RetrievalPlanner`, `SearchProvider`, `SemanticSearchProvider`, `KeywordSearchProvider`, `HybridRetriever`, `DocumentRetriever`, `PassageRetriever`, `RerankingProvider`, `EvidenceValidator`, `CitationBuilder`, `ExternalResearchProvider`, and `RetrievalEvaluator`.

---

## 4. Hybrid Ranking & Jurisdiction Precedence (`hybridSearch.js`)

- **Default Weights (`DEFAULT_RANKING_CONFIG`):** `keywordWeight: 0.42`, `semanticWeight: 0.30`, `authorityWeight: 0.14`, `jurisdictionWeight: 0.09`, `freshnessWeight: 0.05`, `wrongJurisdictionPenalty: 0.55`, `minRelevanceScore: 0.12`.
- **KeywordSearchProvider:** Combines BM25-like lexical scoring with exact legal identifier boosts (`extractExactLegalIdentifiers`: Section/Article/Rule numbers, `F.No.`/`G.O.` notification codes, ISO/DMY dates, Act acronyms/years, `SRC-*`/`DOC-*` IDs).
- **SemanticSearchProvider:** Uses embedding cosine similarity when embeddings are supplied; otherwise runs bilingual Hindi/Hinglish/English conceptual clustering (`SEMANTIC_CONCEPT_CLUSTERS`) plus character-trigram similarity.
- **Metadata Filtering (`applyMetadataFilters`):** Filters by `jurisdiction_codes`, `state`, `district`, `government_level`, `issuing_authority`, `department`, `doc_type`, `publication_date_from/to`, `effective_date_from/to`, `active_status`, `include_historical`, `include_unverified`, `authority_class`, and `strict_jurisdiction`.
- **Jurisdiction-Precedence Guard:** `DefaultRerankingProvider` subtracts `wrongJurisdictionPenalty` for out-of-jurisdiction documents and caps their `total_score` strictly below the highest directly applicable in-jurisdiction document (`maxApplicableScore - 0.15`).
- **Performance & Cost Controls:** `createHybridRetriever` maintains a bounded LRU/TTL cache (`cacheMaxEntries = 100`, `cacheTtlMs = 60_000`) and deterministic pagination (`page`, `page_size`, `total`, `total_pages`).

---

## 5. Multi-Authority Planning & Structured Passage Extraction

- `RetrievalPlanner` decomposes multi-issue or multi-department scenarios (scholarship rejection, unpaid salary + termination, property + mutation, pension grievance + RTI, cyber fraud + RBI dispute) into targeted `sub_queries` combined across multiple documents.
- `PassageRetriever` splits long text on legal boundaries (`Section`, `Sub-section`, `Clause`, `Rule`, `Article`, Markdown headings) and PDF page markers (`[Page N]`, `Page N:`, `\f`), preserving `page_number`, `section_or_heading`, `context_before`, and `context_after`.
