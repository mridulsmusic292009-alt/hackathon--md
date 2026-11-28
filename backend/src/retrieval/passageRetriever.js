import { validateDocumentRetriever, validatePassageRetriever } from './contracts.js';
import { tokenizeForSearch } from '../knowledge/retriever.js';

function splitStructuredSegments(doc) {
  // 1. Prefer curated/pre-parsed passages when present
  if (Array.isArray(doc.passages) && doc.passages.length > 0) {
    return doc.passages.map((p, idx) => ({
      passage_id: p.passage_id || `${doc.id || doc.source_id}#P${idx + 1}`,
      section_or_heading: p.section || doc.section_ref || null,
      page_number: Number.isInteger(p.page_number) ? p.page_number : null,
      text: p.text_en || p.text || '',
      text_hi: p.text_hi || '',
    }));
  }

  const rawText = String(doc.content_text || doc.content_en || '').trim();
  if (!rawText) return [];

  // 2. Split on PDF page markers or legal section/heading boundaries cleanly
  const markerSplit = rawText.split(/(?=(?:\[Page\s+\d+\]|Page\s+\d+\s*:|#{1,3}\s+|Section\s+\d+|Sub-section\s*\(\d+\)|Clause\s+\d+|Rule\s+\d+|Article\s+\d+|\f))/i);
  let currentPage = Number.isInteger(doc.page_number) ? doc.page_number : null;
  const annotated = [];

  for (const rawPart of markerSplit) {
    const chunk = rawPart.replace(/^\f+/, '').trim();
    if (!chunk) continue;
    const pageMatch = chunk.match(/(?:\[Page\s+(\d+)\]|Page\s+(\d+)\s*:)/i);
    if (pageMatch) {
      currentPage = Number(pageMatch[1] || pageMatch[2]);
    }
    if (chunk.length < 15 && /^(?:\[Page\s+\d+\]|Page\s+\d+\s*:)$/i.test(chunk)) {
      continue;
    }
    if (chunk.length >= 15) {
      annotated.push({ chunk, pageNumber: currentPage });
    }
  }

  const segments = annotated.length > 0 ? annotated : [{ chunk: rawText, pageNumber: currentPage }];

  return segments.map(({ chunk, pageNumber }, idx) => {
    const headingMatch = chunk.match(/^(?:\[Page\s+\d+\]\s*)?(?:#{1,3}\s+([^\n]+)|((?:Section|Sub-section|Clause|Rule|Article)\s+[0-9A-Za-z()]+[^\n.]*))/i);
    const section = headingMatch ? (headingMatch[1] || headingMatch[2] || '').trim() : doc.section_ref || null;

    return {
      passage_id: `${doc.id || doc.source_id || 'DOC'}#P${idx + 1}`,
      section_or_heading: section,
      page_number: pageNumber,
      text: chunk,
      text_hi: doc.content_hi_plain || '',
    };
  });
}

export function createDocumentRetriever() {
  return validateDocumentRetriever({
    id: 'structured_document_retriever',

    getDocuments(rankedResults = []) {
      return rankedResults.map((r) => ({
        ...r.document,
        relevance_info: {
          total_score: r.total_score,
          keyword_score: r.keyword_score,
          semantic_score: r.semantic_score,
          authority_score: r.authority_score,
          jurisdiction_score: r.jurisdiction_score,
          freshness_score: r.freshness_score,
          matched_terms: r.matched_terms || [],
        },
      }));
    },
  });
}

export function createPassageRetriever() {
  return validatePassageRetriever({
    id: 'legal_structure_passage_retriever',

    extractPassages({ query, rankedResults = [], maxPassagesPerDoc = 2, maxTotalPassages = 12 } = {}) {
      const tokens = tokenizeForSearch(query);
      const collected = [];

      for (const item of rankedResults) {
        const doc = item.document;
        const segments = splitStructuredSegments(doc);
        if (segments.length === 0) continue;

        const scoredSegs = segments
          .map((seg, idx) => {
            const hay = `${seg.section_or_heading || ''} ${seg.text} ${seg.text_hi}`.toLowerCase();
            const hits = tokens.reduce((acc, tok) => (hay.includes(tok) ? acc + 1 : acc), 0);
            return {
              seg,
              idx,
              hits,
            };
          })
          .sort((a, b) => b.hits - a.hits);

        const chosen = scoredSegs.slice(0, maxPassagesPerDoc);
        for (const c of chosen) {
          const prev = c.idx > 0 ? segments[c.idx - 1].text.slice(-180) : '';
          const next = c.idx + 1 < segments.length ? segments[c.idx + 1].text.slice(0, 180) : '';
          collected.push({
            document: doc,
            passage_id: c.seg.passage_id,
            relevant_passage: c.seg.text,
            page_number: c.seg.page_number,
            section_or_heading: c.seg.section_or_heading,
            context_before: prev,
            context_after: next,
            relevance_info: {
              total_score: item.total_score,
              keyword_score: item.keyword_score,
              semantic_score: item.semantic_score,
              authority_score: item.authority_score,
              jurisdiction_score: item.jurisdiction_score,
              freshness_score: item.freshness_score,
              matched_terms: item.matched_terms || [],
            },
          });
        }
      }

      return collected.slice(0, maxTotalPassages);
    },
  });
}
