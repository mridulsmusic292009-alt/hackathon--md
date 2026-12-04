# HAQ 2.0 — Part 6A Multilingual Architecture

**Module:** `backend/src/expansion/multilingualEngine.js` (`SUPPORTED_LANGUAGES`, `detectIndianLanguage`, `translateQueryForRetrieval`, `evaluateMultilingualSupport`)  
**Endpoint:** `GET /api/v1/expansion/languages`

---

## 1. Language Tiers (Honest Support Claims)

Haq never equates machine translation with verified legal equivalence:
- **`full_verified` (3):** English (`en`), Hindi Devanagari (`hi`), Hinglish (`hinglish`) — full understanding, curated translations, safety patterns, and templates.
- **`retrieval_assisted` (7):** Marathi (`mr`), Bengali (`bn`), Tamil (`ta`), Telugu (`te`), Gujarati (`gu`), Kannada (`kn`), Punjabi (`pa`) — script identification + cross-lingual legal-concept query bridge while preserving official English/Hindi source titles (`source_title_preserved: true`).

---

## 2. Per-Language Evaluation Metrics

`evaluateMultilingualSupport()` tests `en`, `hi`, `hinglish`, `mr`, `bn`, and `ta` separately for script/language understanding, hybrid retrieval hits, legal terminology alignment, and citation preservation. Official `@google/genai` SDK remains the sole AI provider (no OpenRouter added).
