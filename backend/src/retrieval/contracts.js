import { z } from 'zod';

export const MetadataFilterSchema = z.object({
  jurisdiction_codes: z.array(z.string().min(1)).optional(),
  state: z.string().nullable().optional(),
  district: z.string().nullable().optional(),
  government_level: z.string().nullable().optional(),
  issuing_authority: z.string().nullable().optional(),
  department: z.string().nullable().optional(),
  doc_type: z.string().nullable().optional(),
  publication_date_from: z.string().nullable().optional(),
  publication_date_to: z.string().nullable().optional(),
  effective_date_from: z.string().nullable().optional(),
  effective_date_to: z.string().nullable().optional(),
  active_status: z.enum(['active', 'amended', 'superseded', 'repealed', 'all']).optional(),
  include_historical: z.boolean().optional().default(false),
  include_unverified: z.boolean().optional().default(false),
  authority_class: z.string().nullable().optional(),
  reliability_class: z.string().nullable().optional(),
  strict_jurisdiction: z.boolean().optional().default(true),
});

export const RelevanceInfoSchema = z.object({
  total_score: z.number().min(0),
  keyword_score: z.number().min(0),
  semantic_score: z.number().min(0),
  authority_score: z.number().min(0),
  jurisdiction_score: z.number().min(0),
  freshness_score: z.number().min(0),
  matched_terms: z.array(z.string()).default([]),
});

// Full 16-field Part 3A Evidence Contract (Phase 6)
export const StructuredEvidenceSchema = z.object({
  evidence_id: z.string().min(1),
  document_id: z.string().min(1),
  source_id: z.string().min(1),
  document_title: z.string().min(1),
  issuing_authority: z.string().min(1),
  original_url: z.string().url(),
  relevant_passage: z.string().min(1),
  page_number: z.number().int().positive().nullable().default(null),
  section_or_heading: z.string().nullable().default(null),
  publication_date: z.string().nullable().default(null),
  effective_date: z.string().nullable().default(null),
  retrieval_date: z.string().min(1),
  jurisdiction: z.string().min(1),
  verification_status: z.string().min(1),
  document_version: z.string().min(1),
  relevance_info: RelevanceInfoSchema,
  context_before: z.string().optional().default(''),
  context_after: z.string().optional().default(''),
  content_hash: z.string().optional(),
  sanitized: z.boolean().optional().default(true),
  provider_id: z.string().optional().default('hybrid_retriever'),
});

export const RetrievalPlanSchema = z.object({
  primary_query: z.string().min(1),
  sub_queries: z
    .array(
      z.object({
        query: z.string().min(1),
        purpose: z.string().min(1),
        required_subjects: z.array(z.string()).default([]),
      })
    )
    .min(1),
  metadata_filters: MetadataFilterSchema,
  multi_source_required: z.boolean().default(false),
  requires_external_research: z.boolean().default(false),
  external_research_reason: z.string().nullable().default(null),
});

export const ContradictionItemSchema = z.object({
  type: z.enum([
    'conflicting_documents',
    'superseded_document',
    'potentially_outdated',
    'effective_vs_publication_mismatch',
    'draft_vs_final',
    'jurisdiction_mismatch',
    'historical_vs_current',
  ]),
  severity: z.enum(['info', 'warning', 'high']),
  document_ids: z.array(z.string()).default([]),
  description: z.string().min(1),
  requires_human_review: z.boolean().default(true),
});

export const FreshnessWarningSchema = z.object({
  document_id: z.string().min(1),
  status: z.string().min(1),
  last_checked_at: z.string().nullable().default(null),
  effective_date: z.string().nullable().default(null),
  publication_date: z.string().nullable().default(null),
  message: z.string().min(1),
});

function assertProviderShape(obj, contractName, requiredMethods = []) {
  if (!obj || typeof obj !== 'object') {
    throw new Error(`${contractName} must be an object`);
  }
  for (const fn of requiredMethods) {
    if (typeof obj[fn] !== 'function') {
      throw new Error(`${contractName} must implement ${fn}()`);
    }
  }
  return obj;
}

export const validateRetrievalPlanner = (p) => assertProviderShape(p, 'RetrievalPlanner', ['plan']);
export const validateSearchProvider = (p) => assertProviderShape(p, 'SearchProvider', ['search']);
export const validateSemanticSearchProvider = (p) => assertProviderShape(p, 'SemanticSearchProvider', ['search']);
export const validateKeywordSearchProvider = (p) => assertProviderShape(p, 'KeywordSearchProvider', ['search']);
export const validateHybridRetriever = (p) => assertProviderShape(p, 'HybridRetriever', ['search']);
export const validateDocumentRetriever = (p) => assertProviderShape(p, 'DocumentRetriever', ['getDocuments']);
export const validatePassageRetriever = (p) => assertProviderShape(p, 'PassageRetriever', ['extractPassages']);
export const validateRerankingProvider = (p) => assertProviderShape(p, 'RerankingProvider', ['rerank']);
export const validateEvidenceValidator = (p) => assertProviderShape(p, 'EvidenceValidator', ['validate']);
export const validateCitationBuilder = (p) => assertProviderShape(p, 'CitationBuilder', ['build']);
export const validateExternalResearchProvider = (p) =>
  assertProviderShape(p, 'ExternalResearchProvider', ['research']);
export const validateRetrievalEvaluator = (p) => assertProviderShape(p, 'RetrievalEvaluator', ['evaluate']);

export const RETRIEVAL_CONTRACTS = [
  'RetrievalPlanner',
  'SearchProvider',
  'SemanticSearchProvider',
  'KeywordSearchProvider',
  'HybridRetriever',
  'DocumentRetriever',
  'PassageRetriever',
  'RerankingProvider',
  'EvidenceValidator',
  'CitationBuilder',
  'ExternalResearchProvider',
  'RetrievalEvaluator',
];
