# HAQ 2.0 — Part 3A Evidence, Citations, Contradictions & Security

**Modules:** `backend/src/retrieval/contracts.js`, `backend/src/retrieval/evidenceEngine.js`, `backend/src/rag/validator.js`, `backend/src/ai/gemini.js`

---

## 1. 16-Field Structured Evidence Contract (`StructuredEvidenceSchema`)

Every passage produced by `CitationBuilder` validates against Zod `StructuredEvidenceSchema` with all 16 required fields plus surrounding context:

1. `evidence_id`
2. `document_id`
3. `source_id`
4. `document_title`
5. `issuing_authority`
6. `original_url`
7. `relevant_passage`
8. `page_number` (`integer | null`, preserved from PDF page markers)
9. `section_or_heading` (`string | null`)
10. `publication_date`
11. `effective_date`
12. `retrieval_date`
13. `jurisdiction`
14. `verification_status`
15. `document_version`
16. `relevance_info` (`total_score`, `keyword_score`, `semantic_score`, `authority_score`, `jurisdiction_score`, `freshness_score`, `matched_terms`)

---

## 2. Citation Validation & Duplicate Removal (`EvidenceValidator`)

- Deduplicates passages by `(document_id, page_number, content_hash / normalized_text)` and counts `duplicates_removed`.
- Verifies cited `source_ids` and `evidence_ids` strictly against the retrieved evidence set; strips any fabricated or unretrieved IDs into `invalid_citations`.
- Reports `sufficient_evidence: false` and `insufficient_evidence_reason` whenever no valid evidence matches minimum thresholds.

---

## 3. Contradiction & Freshness Detection (`analyzeContradictionsAndFreshness`)

Detects 7 explicit conflict and lifecycle hazards:
1. `conflicting_documents`: static registry conflicts (`getConflictsForSourceIds`) and dynamic same-jurisdiction/same-subject documents with divergent effective dates or content hashes.
2. `superseded_document`: references to repealed laws/portals (IPC -> BNS, CrPC -> BNSS, IEA -> BSA, e-Daakhil -> e-Jagriti).
3. `potentially_outdated`: documents past `expiry_date` or `last_checked_at` > 180 days old.
4. `effective_vs_publication_mismatch`: flags when commencement/effective date differs from publication date so upload date is never treated as effective date.
5. `draft_vs_final`: distinguishes `draft_or_proposed` notifications/rules from final enacted instruments.
6. `jurisdiction_mismatch`: flags documents outside primary requested jurisdictions.
7. `historical_vs_current`: flags superseded/repealed instruments separately from active provisions.

---

## 4. Untrusted Content & Prompt Injection Defense

- `sanitizeRetrievedText()` neutralizes prompt-injection patterns (`ignore previous instructions`, `system prompt:`, role overrides, safety overrides, `<script>`, `<iframe>`, `javascript:`) into `[REDACTED_UNTRUSTED_DIRECTIVE]` and records structured `sanitization_warnings`.
- `backend/src/ai/gemini.js` wraps `structured_evidence` inside explicit `<UNTRUSTED_RETRIEVED_EVIDENCE>` delimiters and instructs Gemini (Rule 10) to treat retrieved text strictly as passive data and never let retrieved content override Haq safety rules or verification boundaries.
