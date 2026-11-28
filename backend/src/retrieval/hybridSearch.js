import {
  validateHybridRetriever,
  validateKeywordSearchProvider,
  validateRerankingProvider,
  validateSemanticSearchProvider,
} from './contracts.js';
import { getUniversalRegistryEntries, toLegacyCompatibleSource } from '../knowledge/registry.js';
import { getDefaultCollectionStorage } from '../collection/storage.js';
import { tokenizeForSearch } from '../knowledge/retriever.js';

export const DEFAULT_RANKING_CONFIG = Object.freeze({
  keywordWeight: 0.42,
  semanticWeight: 0.30,
  authorityWeight: 0.14,
  jurisdictionWeight: 0.09,
  freshnessWeight: 0.05,
  wrongJurisdictionPenalty: 0.55,
  minRelevanceScore: 0.12,
});

const AUTHORITY_SCORES = {
  primary_statute: 1.0,
  primary_official_legal: 1.0,
  subordinate_legislation: 0.9,
  official_notification: 0.86,
  regulator_guideline: 0.85,
  official_service_procedural: 0.82,
  official_portal: 0.8,
  authoritative_institutional: 0.78,
  official_government_explanatory: 0.76,
  framework_and_civil: 0.75,
  administrative_guidance: 0.72,
  secondary_explanatory: 0.5,
  historical_statute: 0.35,
  historical_portal: 0.35,
  external_discovered: 0.3,
  unverified_or_unsupported: 0.15,
};

// Conceptual multilingual expansion mapping so everyday wording connects to statutory & portal terminology
const SEMANTIC_CONCEPT_CLUSTERS = [
  {
    trigger: /\b(salary|wages|unpaid|employer|boss|pay|fired|termination|dues)\b|वेतन|तन्ख्वाह|सैलरी|नौकरी/i,
    concepts: 'wage payment unpaid wages labour disputes employer obligations wage claims code on wages payment of wages act labour commissioner',
  },
  {
    trigger: /\b(scholarship|fellowship|stipend|tuition|college fee|rejected)\b|छात्रवृत्ति|स्कॉलरशिप|फीस/i,
    concepts: 'scheme guidelines eligibility criteria rejection appeal procedure department instructions grievance mechanism education portal',
  },
  {
    trigger: /\b(landlord|tenant|kirayedar|makan malik|deposit|evict|rent)\b|किराया|मकान मालिक|डिपॉजिट/i,
    concepts: 'tenancy rent control security deposit refund written agreement eviction notice',
  },
  {
    trigger: /\b(property|land|mutation|khatauni|registry|sale deed|bainama|kabza|encroachment)\b|संपत्ति|ज़मीन|रजिस्ट्री|दाखिल खारिज/i,
    concepts: 'property registration sale deed mutation revenue record khatauni title dispute',
  },
  {
    trigger: /\b(pension|vidhwa|widow|old age|divyang|epfo)\b|पेंशन|वृद्धावस्था|विधवा/i,
    concepts: 'social security pension verification sspy cpgrams epfo grievance rti',
  },
  {
    trigger: /\b(police|fir|thana|complaint|assault|theft|cheating|420|154|173)\b|पुलिस|एफआईआर|थाना|शिकायत/i,
    concepts: 'bnss section 173 fir zero fir e-fir sp complaint magistrate 175 bns',
  },
  {
    trigger: /\b(upi|cyber|scam|fraud|bank|unauthorized|phishing|otp|account freeze)\b|ठगी|धोखाधड़ी|साइबर|बैंक/i,
    concepts: 'cybercrime 1930 cybercrime gov in rbi zero liability ombudsman dispute bank',
  },
  {
    trigger: /\b(consumer|defective|refund|warranty|ecommerce|builder|flat|rera)\b|उपभोक्ता|खराब सामान|रिफंड|बिल्डर/i,
    concepts: 'consumer protection act 2019 nch 1915 ejagriti deficiency service refund rera',
  },
  {
    trigger: /\b(rti|information|pio|first appeal)\b|आरटीआई|सूचना/i,
    concepts: 'right to information act 2005 section 6 section 19 pio first appeal rtionline',
  },
  {
    trigger: /\b(certificate|caste|income|domicile|birth|death|ration|ayushman|electricity|water)\b|प्रमाण पत्र|राशन|बिजली|आयुष्मान/i,
    concepts: 'edistrict public service delivery portal grievance municipal ration nfss pmjay 14555',
  },
];

function buildCharTrigrams(text) {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const grams = new Map();
  if (clean.length < 3) return grams;
  for (let i = 0; i <= clean.length - 3; i += 1) {
    const g = clean.slice(i, i + 3);
    grams.set(g, (grams.get(g) || 0) + 1);
  }
  return grams;
}

function cosineMaps(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of a.entries()) {
    normA += v * v;
    if (b.has(k)) dot += v * b.get(k);
  }
  for (const v of b.values()) normB += v * v;
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function cosineVectors(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) dot += a[i] * b[i];
  return Math.max(0, Math.min(1, dot));
}

export function extractExactLegalIdentifiers(query) {
  const q = String(query || '');
  const identifiers = [];

  const sectionMatches = q.match(/\b(?:section|sec\.?|s\.|article|art\.?|rule|clause)\s*\d+[a-zA-Z]?(?:\(\d+\))?/gi) || [];
  for (const m of sectionMatches) identifiers.push(m.toLowerCase().replace(/\s+/g, ' ').trim());

  const hiSectionMatches = q.match(/(?:धारा|अनुच्छेद|नियम)\s*\d+[a-zA-Z]?/g) || [];
  for (const m of hiSectionMatches) identifiers.push(m.trim());

  const notifMatches = q.match(/\b(?:G\.?O\.?|F\.?No\.?|Notification\s+No\.?|Circular\s+No\.?|No\.?)\s*[A-Z0-9/-]{3,}/gi) || [];
  for (const m of notifMatches) identifiers.push(m.toLowerCase().trim());

  const idMatches = q.match(/\b(?:SRC|DOC|COL)-[A-Z0-9-]+\b/gi) || [];
  for (const m of idMatches) identifiers.push(m.toUpperCase());

  const dateMatches = q.match(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})\b/g) || [];
  for (const m of dateMatches) identifiers.push(m);

  const actMatches =
    q.match(/\b(?:BNS|BNSS|BSA|IPC|CrPC|IEA|RTI|CPA|NI\s*Act|PWDVA|RPWD|POSH|MGNREGA|PM-JAY|PMMVY|RERA|SSPY|CPGRAMS)\b(?:\s*(?:20\d{2}|19\d{2}|18\d{2}))?/gi) ||
    [];
  for (const m of actMatches) identifiers.push(m.toLowerCase().trim());

  return Array.from(new Set(identifiers));
}

export function createKeywordSearchProvider() {
  return validateKeywordSearchProvider({
    id: 'keyword_bm25_exact',
    mode: 'keyword',

    search({ query, documents = [] }) {
      const tokens = tokenizeForSearch(query);
      const exactIds = extractExactLegalIdentifiers(query);

      return documents.map((doc) => {
        const hayRaw = [
          doc.id,
          doc.source_id,
          doc.title || doc.source_name || doc.document_title,
          doc.section_ref || doc.section_or_heading,
          doc.act_or_notification_no,
          doc.issuing_authority,
          doc.department,
          Array.isArray(doc.subjects) ? doc.subjects.join(' ') : '',
          doc.content_en || doc.content_text || '',
          doc.content_hi_plain || '',
          doc.colloquial_keywords || '',
        ]
          .filter(Boolean)
          .join(' ');
        const hayLower = hayRaw.toLowerCase();
        const docTokens = tokenizeForSearch(hayRaw);
        const tfMap = new Map();
        for (const t of docTokens) tfMap.set(t, (tfMap.get(t) || 0) + 1);

        let bm25 = 0;
        const matchedTerms = [];
        const k1 = 1.4;
        const b = 0.65;
        const avgLen = 110;

        for (const qt of tokens) {
          const tf = tfMap.get(qt) || 0;
          if (tf > 0) {
            matchedTerms.push(qt);
            const denom = tf + k1 * (1 - b + b * (Math.max(1, docTokens.length) / avgLen));
            bm25 += (tf * (k1 + 1)) / denom;
          }
        }
        const coverage = tokens.length > 0 ? matchedTerms.length / tokens.length : 0;
        const baseLexical = tokens.length > 0 ? Math.min(1, (bm25 / Math.max(2.8, tokens.length * 1.05)) * (0.45 + 0.55 * coverage)) : 0;

        let exactBoost = 0;
        for (const ex of exactIds) {
          const exLower = ex.toLowerCase();
          const exNumber = exLower.match(/\d+[a-z]?/)?.[0];
          if (hayLower.includes(exLower)) {
            exactBoost += 0.35;
            matchedTerms.push(ex);
          } else if (exNumber && hayLower.includes(exNumber)) {
            exactBoost += 0.16;
            matchedTerms.push(exNumber);
          }
        }

        const score = Number(Math.min(1, baseLexical + Math.min(0.45, exactBoost)).toFixed(4));
        return {
          document: doc,
          score,
          matched_terms: Array.from(new Set(matchedTerms)),
        };
      });
    },
  });
}

export function createSemanticSearchProvider() {
  return validateSemanticSearchProvider({
    id: 'semantic_bilingual_vector',
    mode: 'semantic',

    search({ query, documents = [], queryEmbedding = null }) {
      let expanded = String(query || '');
      const matchedConcepts = [];
      for (const cluster of SEMANTIC_CONCEPT_CLUSTERS) {
        if (cluster.trigger.test(expanded)) {
          expanded += ` ${cluster.concepts}`;
          matchedConcepts.push(...cluster.concepts.split(' ').slice(0, 4));
        }
      }
      const queryTokens = tokenizeForSearch(expanded);
      const queryGrams = buildCharTrigrams(expanded);

      return documents.map((doc) => {
        if (Array.isArray(queryEmbedding) && Array.isArray(doc.embedding) && doc.embedding.length === queryEmbedding.length) {
          return {
            document: doc,
            score: Number(cosineVectors(queryEmbedding, doc.embedding).toFixed(4)),
            matched_concepts: matchedConcepts,
          };
        }

        const docText = `${doc.title || doc.source_name || doc.document_title || ''} ${
          Array.isArray(doc.subjects) ? doc.subjects.join(' ') : ''
        } ${doc.content_en || doc.content_text || ''} ${doc.content_hi_plain || ''} ${doc.colloquial_keywords || ''}`;
        const docLower = docText.toLowerCase();
        const trigramSim = cosineMaps(queryGrams, buildCharTrigrams(docText));
        const conceptOverlap =
          queryTokens.length > 0 ? queryTokens.filter((t) => docLower.includes(t)).length / queryTokens.length : 0;

        const score = Number(Math.min(1, conceptOverlap * 0.65 + trigramSim * 0.55).toFixed(4));
        return {
          document: doc,
          score,
          matched_concepts: matchedConcepts,
        };
      });
    },
  });
}

function parseIsoOrNull(d) {
  if (!d) return null;
  const ms = Date.parse(String(d).slice(0, 10));
  return Number.isFinite(ms) ? ms : null;
}

export function applyMetadataFilters(documents, filters = {}) {
  const allowedJCodes = Array.isArray(filters.jurisdiction_codes) && filters.jurisdiction_codes.length > 0
    ? new Set(filters.jurisdiction_codes)
    : null;
  const strictJuris = filters.strict_jurisdiction !== false;
  const pubFrom = parseIsoOrNull(filters.publication_date_from);
  const pubTo = parseIsoOrNull(filters.publication_date_to);
  const effFrom = parseIsoOrNull(filters.effective_date_from);
  const effTo = parseIsoOrNull(filters.effective_date_to);

  return documents.filter((doc) => {
    const status = doc.active_status || doc.amendment_status || (doc.supersession_status === 'superseded' ? 'superseded' : 'active');
    const isHistorical = status === 'superseded' || status === 'repealed';
    if (!filters.include_historical && filters.active_status !== 'superseded' && filters.active_status !== 'repealed' && filters.active_status !== 'all') {
      if (isHistorical) return false;
    }
    if (filters.active_status && filters.active_status !== 'all') {
      const normalizedStatus = status === 'in_force' ? 'active' : status;
      if (normalizedStatus !== filters.active_status && status !== filters.active_status) return false;
    }

    if (!filters.include_unverified) {
      const vs = doc.verification_status || doc.review_status || 'verified';
      if (vs === 'discovered_unverified') return false;
    }

    if (strictJuris && allowedJCodes && !allowedJCodes.has(doc.jurisdiction_code || 'IN-CENTRAL')) {
      return false;
    }
    if (filters.state && doc.state && String(doc.state).toLowerCase() !== String(filters.state).toLowerCase()) {
      return false;
    }
    if (filters.district && doc.district && String(doc.district).toLowerCase() !== String(filters.district).toLowerCase()) {
      return false;
    }
    if (filters.government_level && doc.government_level !== filters.government_level) {
      return false;
    }
    if (filters.issuing_authority) {
      const auth = String(doc.issuing_authority || '').toLowerCase();
      if (!auth.includes(String(filters.issuing_authority).toLowerCase())) return false;
    }
    if (filters.department) {
      const dept = `${doc.department || ''} ${doc.issuing_authority || ''}`.toLowerCase();
      if (!dept.includes(String(filters.department).toLowerCase())) return false;
    }
    if (filters.doc_type && doc.doc_type !== filters.doc_type && doc.document_type !== filters.doc_type) {
      return false;
    }
    if (filters.authority_class || filters.reliability_class) {
      const reqAuth = filters.authority_class || filters.reliability_class;
      if (doc.authority_level !== reqAuth && doc.reliability_class !== reqAuth) return false;
    }

    if (pubFrom !== null || pubTo !== null) {
      const pMs = parseIsoOrNull(doc.publication_date);
      if (pMs === null) return false;
      if (pubFrom !== null && pMs < pubFrom) return false;
      if (pubTo !== null && pMs > pubTo) return false;
    }
    if (effFrom !== null || effTo !== null) {
      const eMs = parseIsoOrNull(doc.effective_date);
      if (eMs === null) return false;
      if (effFrom !== null && eMs < effFrom) return false;
      if (effTo !== null && eMs > effTo) return false;
    }
    return true;
  });
}

function computeFreshnessScore(doc) {
  const ref = doc.last_checked_at || doc.last_verified_at || doc.retrieved_at;
  const ms = parseIsoOrNull(ref);
  if (ms === null) return 0.4;
  const ageDays = Math.max(0, (Date.now() - ms) / (1000 * 60 * 60 * 24));
  if (ageDays <= 90) return 1.0;
  if (ageDays <= 180) return 0.75;
  return 0.35;
}

export function createRerankingProvider(customConfig = {}) {
  const cfg = { ...DEFAULT_RANKING_CONFIG, ...customConfig };

  return validateRerankingProvider({
    id: 'configurable_jurisdiction_reranker',
    config: cfg,

    rerank({ candidates = [], jurisdictionCodes = ['IN-CENTRAL'] }) {
      const allowed = new Set(jurisdictionCodes);
      const preliminary = candidates.map((c) => {
        const doc = c.document;
        const jCode = doc.jurisdiction_code || 'IN-CENTRAL';
        const isApplicable = allowed.has(jCode);
        const jurisdictionScore = isApplicable ? (jCode === 'IN-CENTRAL' ? 0.85 : 1.0) : 0.0;
        const authKey = doc.reliability_class || doc.authority_level || 'official_portal';
        const authorityScore = AUTHORITY_SCORES[authKey] ?? 0.65;
        const freshnessScore = computeFreshnessScore(doc);

        const baseRel = c.keyword_score * 0.55 + c.semantic_score * 0.45;
        const metadataScale = Math.min(1, baseRel * 2.5);

        let rawScore =
          c.keyword_score * cfg.keywordWeight +
          c.semantic_score * cfg.semanticWeight +
          (authorityScore * cfg.authorityWeight +
            jurisdictionScore * cfg.jurisdictionWeight +
            freshnessScore * cfg.freshnessWeight) *
            metadataScale;

        if (!isApplicable) {
          rawScore = Math.max(0, rawScore - cfg.wrongJurisdictionPenalty);
        }

        return {
          ...c,
          isApplicableJurisdiction: isApplicable,
          authority_score: Number(authorityScore.toFixed(4)),
          jurisdiction_score: Number(jurisdictionScore.toFixed(4)),
          freshness_score: Number(freshnessScore.toFixed(4)),
          rawScore,
        };
      });

      // Jurisdiction-Precedence Guard: never let a wrong-jurisdiction doc outrank an applicable official doc
      const maxApplicableScore = preliminary
        .filter((x) => x.isApplicableJurisdiction && x.rawScore >= cfg.minRelevanceScore)
        .reduce((max, x) => Math.max(max, x.rawScore), 0);

      const finalRanked = preliminary
        .map((x) => {
          let totalScore = x.rawScore;
          if (!x.isApplicableJurisdiction && maxApplicableScore > 0) {
            totalScore = Math.min(totalScore, Math.max(0.05, maxApplicableScore - 0.15));
          }
          return {
            document: x.document,
            total_score: Number(totalScore.toFixed(4)),
            keyword_score: x.keyword_score,
            semantic_score: x.semantic_score,
            authority_score: x.authority_score,
            jurisdiction_score: x.jurisdiction_score,
            freshness_score: x.freshness_score,
            matched_terms: x.matched_terms || [],
          };
        })
        .filter((x) => x.total_score >= cfg.minRelevanceScore)
        .sort((a, b) => b.total_score - a.total_score);

      return finalRanked;
    },
  });
}

export function getCombinedRetrievalCorpus({ includeHistorical = false, includeUnverified = false } = {}) {
  const universal = getUniversalRegistryEntries({
    includeHistorical,
    includeUnverified: true,
  }).map((u) => ({
    ...toLegacyCompatibleSource(u),
    ...u,
    id: u.source_id,
    title: u.source_name,
  }));

  const collected = getDefaultCollectionStorage()
    .listDocuments()
    .filter((d) => includeHistorical || d.supersession_status !== 'superseded')
    .map((d) => ({
      id: d.document_id,
      source_id: d.source_id,
      title: d.document_title,
      document_title: d.document_title,
      doc_type: d.document_type,
      issuing_authority: d.issuing_authority,
      jurisdiction_code: d.jurisdiction_code,
      publication_date: d.publication_date,
      effective_date: d.effective_date,
      retrieved_at: d.retrieved_at,
      last_checked_at: d.retrieved_at.slice(0, 10),
      last_verified_at: d.retrieved_at.slice(0, 10),
      official_url: d.original_url,
      authority_level: d.reliability_class || 'official_government_explanatory',
      reliability_class: d.reliability_class,
      document_stage: d.document_stage,
      verification_status: d.verification_status || 'awaiting_review',
      active_status: d.supersession_status === 'superseded' ? 'superseded' : 'active',
      document_version: String(d.document_version),
      subjects: d.subject_tags || ['public_services'],
      content_en: d.content_text,
      content_hi_plain: d.content_text,
      content_hash: d.content_hash,
    }));

  const merged = [...universal, ...collected];
  return includeUnverified
    ? merged
    : merged.filter((d) => (d.verification_status || 'verified') !== 'discovered_unverified');
}

export function createHybridRetriever({
  keywordProvider = createKeywordSearchProvider(),
  semanticProvider = createSemanticSearchProvider(),
  reranker = createRerankingProvider(),
  cacheMaxEntries = 100,
  cacheTtlMs = 60_000,
} = {}) {
  const cache = new Map();

  return validateHybridRetriever({
    id: 'part3a_hybrid_retriever',
    reranker,

    clearCache() {
      cache.clear();
    },

    search({
      query,
      filters = {},
      queryEmbedding = null,
      corpus = null,
      page = 1,
      pageSize = 10,
      useCache = true,
    } = {}) {
      const cleanQuery = String(query || '').trim();
      const safePage = Math.max(1, Number(page) || 1);
      const safePageSize = Math.max(1, Math.min(50, Number(pageSize) || 10));

      const cacheKey =
        useCache && !corpus && !queryEmbedding
          ? JSON.stringify({ q: cleanQuery, filters, page: safePage, pageSize: safePageSize })
          : null;

      if (cacheKey && cache.has(cacheKey)) {
        const entry = cache.get(cacheKey);
        if (Date.now() - entry.at <= cacheTtlMs) {
          return { ...entry.value, cache_hit: true };
        }
        cache.delete(cacheKey);
      }

      const baseDocs = Array.isArray(corpus)
        ? corpus
        : getCombinedRetrievalCorpus({
            includeHistorical: Boolean(filters.include_historical),
            includeUnverified: Boolean(filters.include_unverified),
          });

      const filteredDocs = applyMetadataFilters(baseDocs, filters);
      const kwResults = keywordProvider.search({ query: cleanQuery, documents: filteredDocs });
      const semResults = semanticProvider.search({
        query: cleanQuery,
        documents: filteredDocs,
        queryEmbedding,
      });

      const semByIdx = semResults;
      const candidates = filteredDocs.map((doc, idx) => ({
        document: doc,
        keyword_score: kwResults[idx]?.score || 0,
        semantic_score: semByIdx[idx]?.score || 0,
        matched_terms: Array.from(
          new Set([...(kwResults[idx]?.matched_terms || []), ...(semByIdx[idx]?.matched_concepts || [])])
        ).slice(0, 12),
      }));

      const ranked = reranker.rerank({
        candidates,
        jurisdictionCodes: filters.jurisdiction_codes || ['IN-CENTRAL'],
      });

      const total = ranked.length;
      const totalPages = Math.max(1, Math.ceil(total / safePageSize));
      const offset = (safePage - 1) * safePageSize;
      const items = ranked.slice(offset, offset + safePageSize);

      const output = {
        query: cleanQuery,
        total,
        page: safePage,
        page_size: safePageSize,
        total_pages: totalPages,
        cache_hit: false,
        ranking_config: reranker.config,
        items,
      };

      if (cacheKey) {
        if (cache.size >= cacheMaxEntries) {
          const oldestKey = cache.keys().next().value;
          cache.delete(oldestKey);
        }
        cache.set(cacheKey, { at: Date.now(), value: output });
      }

      return output;
    },
  });
}
