# Haq (हक़) 2.0 — Part 3B Source & Evidence Presentation

**Last Updated:** 2026-11-28  
**Modules:** `frontend/src/components/SourceEvidenceList.tsx`, `frontend/src/components/GuidanceView.tsx`, `frontend/src/components/SourcesView.tsx`, `frontend/src/components/ui/SourceRefTag.tsx`

---

## 1. Structured Evidence & Metadata Presentation

`SourceEvidenceList.tsx` merges `LegalSourceRef[]` (`data.sources`) with matching `StructuredEvidence[]` (16-field Part 3A contract) and `RetrievedPassage[]` without duplicating entries or inventing missing fields:

- **Original Identity Preserved:** Displays the original document title, issuing authority, act/notification number, section/heading, `Page N` (when provided by PDF extraction), jurisdiction, `Published: YYYY-MM-DD`, `Effective: YYYY-MM-DD`, short `YYYY-MM-DD` retrieval/verification date, amendment status, and numeric version (`v2` when supplied).
- **Evidence Excerpts & Context:** Renders relevant passages in an accessible `<blockquote>` along with optional expandable `"Show surrounding context"` (`context_before` / `context_after`).
- **Clickable Official Links:** Uses `SourceRefTag` with safe URL validation (`https://` / `http://`) and smart line-wrapping (`break-words` for titles, `break-all` strictly for URLs) so long `.gov.in` links never cause horizontal overflow on `360px`–`430px` screens.

---

## 2. Plain-Language Honest Verification Statuses

Haq never applies a blanket green `Verified` badge across every government-hosted file:

| Backend Signal | Displayed Badge & Plain Explanation |
|---|---|
| Grounded URL + Authority + Active + Checked <= 180 days | `Verified: YYYY-MM-DD` — *"Official source found and verified with issuing authority metadata."* |
| Last checked > 180 days | `Recheck Needed: YYYY-MM-DD` — *"Last checked over 180 days ago — current applicability not confirmed."* |
| `awaiting_review` / `ingested_unverified` / `discovered_unverified` | `Awaiting review` — *"Retrieved from an official-domain document; current legal applicability requires confirmation."* |
| `amendment_status` = `superseded` or `repealed` | `Historical / Superseded Document` — *"Replaced by a newer statute or portal; shown for historical reference only."* |
| Implicated in `conflicting_documents` | `Sources disagree — confirm portal` — *"Details differ across retrieved records — compare dates and confirm directly on the official portal."* |

---

## 3. Uncertainty, Conflict & Failure UI States (`GuidanceView.tsx`)

1. **Conflicting Sources:** Renders `"Sources Appear Inconsistent — Confirm Officially"` when `contradiction_report.has_contradictions`, `conflict_warnings`, or high-severity/human-review contradiction items exist — listing dates/IDs without arbitrarily declaring one rule certain. Unrelated `severity: 'info'` commencement-date notes are filtered out so ordinary answers stay clean.
2. **Outdated / Transition Notices:** Renders `"Updated Law / Portal Transition Notice"` for superseded laws (e.g., IPC -> BNS 2023) and freshness warnings on cited documents.
3. **External Research Unavailable:** Renders `"External Live Research Unavailable — Using Verified Indexed Sources Only"` whenever `external_research_report.provider_status` is `provider_error`, `provider_unavailable`, or `live_search_disabled` on a current-info query, explicitly stating nothing was fabricated.
4. **Insufficient Evidence / No Matching Source:** Renders clear limitation and DLSA `15100` referral banners without inventing fake citations, and `SourcesView.tsx` provides an **Inspect Details** modal querying `POST /api/v1/retrieval/search` for indexed passages.
