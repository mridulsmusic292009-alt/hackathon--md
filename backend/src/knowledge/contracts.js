import { z } from 'zod';

export const ORCHESTRATION_ACTIONS = [
  'answer_with_verified_info',
  'search_existing_rag',
  'search_multiple_collections',
  'ask_clarifying_question',
  'request_external_research',
  'refer_human_authority',
  'return_limitation_notice',
];

export const SourceMetadataSchema = z.object({
  source_id: z.string().min(1),
  source_name: z.string().min(1),
  official_url: z.string().url(),
  issuing_authority: z.string().min(1),
  government_level: z.enum(['central', 'state', 'ut', 'district', 'local', 'court_tribunal']),
  jurisdiction_code: z.string().min(1),
  state: z.string().nullable().default(null),
  district: z.string().nullable().default(null),
  subjects: z.array(z.string()).min(1),
  doc_type: z.string().min(1),
  publication_date: z.string().nullable().default(null),
  effective_date: z.string().nullable().default(null),
  last_checked_at: z.string().min(1),
  last_updated_at: z.string().min(1),
  authority_level: z.string().min(1),
  verification_status: z.string().min(1),
  retrieval_status: z.string().min(1),
  document_version: z.string().min(1),
  active_status: z.string().min(1),
  superseded_by_id: z.string().nullable().default(null),
});

export const KnowledgeSourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  content_en: z.string().min(1),
  content_hi_plain: z.string().default(''),
  section_ref: z.string().default(''),
  metadata: SourceMetadataSchema,
  passages: z
    .array(
      z.object({
        passage_id: z.string().min(1),
        section: z.string().default(''),
        text_en: z.string().default(''),
        text_hi: z.string().default(''),
      })
    )
    .default([]),
});

export const JurisdictionContextSchema = z.object({
  level: z.enum(['central', 'state', 'ut', 'district', 'local', 'both', 'unknown']),
  state: z.string().nullable().default(null),
  state_code: z.string().nullable().optional(),
  district: z.string().nullable().default(null),
  local_tier: z.enum(['district', 'municipal', 'panchayat', 'court_tribunal', 'public_authority']).nullable().optional(),
  verified: z.boolean(),
  jurisdiction_codes: z.array(z.string()).min(1),
  note: z.string().optional(),
});

export const EvidenceReferenceSchema = z.object({
  source_id: z.string().min(1),
  passage_id: z.string().min(1),
  title: z.string().min(1),
  section_or_page: z.string().default(''),
  official_url: z.string().url(),
  authority_level: z.string().default('official_portal'),
  verification_status: z.string().default('verified'),
  excerpt: z.string().default(''),
  score: z.number().min(0).default(0),
  provider_id: z.string().min(1),
});

export const ConnectedIssueSchema = z.object({
  id: z.string().min(1),
  subject: z.string().min(1),
  domain_hint: z.string().nullable().optional(),
  sub_issue: z.string().nullable().optional(),
  title_en: z.string().min(1),
  title_hi: z.string().min(1),
  summary_en: z.string().default(''),
  summary_hi: z.string().default(''),
  drafts: z.array(z.string()).default([]),
});

// Extensible QueryUnderstanding contract: NO fixed enum over citizen subjects or topics
export const QueryUnderstandingSchema = z.object({
  user_intent: z.string().min(1),
  problem_description: z.string().min(1),
  language: z.enum(['hi', 'hinglish', 'en']),
  script_language: z.string().min(1),
  relevant_entities: z.array(z.string()).default([]),
  people_and_institutions: z.array(z.string()).default([]),
  dates_and_circumstances: z.array(z.string()).default([]),
  applicable_jurisdiction: JurisdictionContextSchema,
  missing_information: z.array(z.string()).default([]),
  connected_issues: z.array(ConnectedIssueSchema).default([]),
  potential_urgency: z.enum(['normal', 'urgent', 'immediate']),
  required_knowledge_and_evidence: z.object({
    subjects: z.array(z.string()).default([]),
    evidence_types: z.array(z.string()).default([]),
    needs_current_information: z.boolean().default(false),
    current_info_reason: z.string().nullable().default(null),
  }),
  suggested_next_action: z.enum(ORCHESTRATION_ACTIONS),
  follow_up_intent: z.string().default('new'),
  used_llm_analysis: z.boolean().default(false),
});

export const RetrievalRequestSchema = z.object({
  query: z.string().min(1),
  understanding: QueryUnderstandingSchema,
  jurisdiction_codes: z.array(z.string()).default(['IN-CENTRAL']),
  subjects: z.array(z.string()).default([]),
  collections: z.array(z.string()).optional(),
  limit: z.number().int().positive().max(50).default(12),
  include_historical: z.boolean().default(false),
  include_unverified: z.boolean().default(false),
  query_embedding: z.array(z.number()).nullable().optional(),
});

export const RetrievalResultSchema = z.object({
  provider_id: z.string().min(1),
  collection_name: z.string().min(1),
  ok: z.boolean(),
  error: z.string().nullable().default(null),
  sources: z.array(z.any()).default([]),
  evidence_references: z.array(EvidenceReferenceSchema).default([]),
  superseded_notices: z.array(z.any()).default([]),
  conflict_warnings: z.array(z.any()).default([]),
  top_score: z.number().min(0).default(0),
  latency_ms: z.number().min(0).default(0),
});

export const OrchestrationDecisionSchema = z.object({
  action: z.enum(ORCHESTRATION_ACTIONS),
  reason: z.string().min(1),
  selected_providers: z.array(z.string()).default([]),
  clarifying_question_id: z.string().nullable().optional(),
  requires_external_research: z.boolean().default(false),
  human_authority_referral: z.boolean().default(false),
  confidence_basis: z.string().min(1),
  fallback_used: z.boolean().default(false),
  retrieval_errors: z.array(z.object({ provider_id: z.string(), error: z.string() })).default([]),
});

export function validateKnowledgeProvider(provider) {
  if (!provider || typeof provider !== 'object') {
    throw new Error('KnowledgeProvider must be an object');
  }
  if (typeof provider.id !== 'string' || !provider.id.trim()) {
    throw new Error('KnowledgeProvider requires a non-empty string "id"');
  }
  if (typeof provider.name !== 'string' || !provider.name.trim()) {
    throw new Error(`KnowledgeProvider "${provider.id}" requires a non-empty string "name"`);
  }
  if (typeof provider.collectionType !== 'string' || !provider.collectionType.trim()) {
    throw new Error(`KnowledgeProvider "${provider.id}" requires a "collectionType"`);
  }
  if (typeof provider.supports !== 'function') {
    throw new Error(`KnowledgeProvider "${provider.id}" must implement supports(request)`);
  }
  if (typeof provider.retrieve !== 'function') {
    throw new Error(`KnowledgeProvider "${provider.id}" must implement retrieve(request)`);
  }
  return provider;
}

export function buildKnowledgeSourceContract(raw) {
  return KnowledgeSourceSchema.parse({
    id: raw.source_id || raw.id,
    title: raw.source_name || raw.title,
    content_en: raw.content_en || '',
    content_hi_plain: raw.content_hi_plain || '',
    section_ref: raw.section_ref || '',
    metadata: {
      source_id: raw.source_id || raw.id,
      source_name: raw.source_name || raw.title,
      official_url: raw.official_url,
      issuing_authority: raw.issuing_authority || 'Official Public Authority',
      government_level: raw.government_level || (raw.jurisdiction_code === 'IN-CENTRAL' ? 'central' : 'state'),
      jurisdiction_code: raw.jurisdiction_code || 'IN-CENTRAL',
      state: raw.state ?? null,
      district: raw.district ?? null,
      subjects: Array.isArray(raw.subjects) && raw.subjects.length > 0 ? raw.subjects : [raw.category_domain || raw.domain_tag || 'general_other'],
      doc_type: raw.doc_type || 'portal_guide',
      publication_date: raw.publication_date ?? null,
      effective_date: raw.effective_date ?? null,
      last_checked_at: raw.last_checked_at || raw.last_verified_at || new Date().toISOString().slice(0, 10),
      last_updated_at: raw.last_updated_at || raw.last_verified_at || new Date().toISOString().slice(0, 10),
      authority_level: raw.authority_level || 'official_portal',
      verification_status: raw.verification_status || raw.review_status || 'verified',
      retrieval_status: raw.retrieval_status || 'active',
      document_version: String(raw.document_version || raw.source_version || '1.0.0'),
      active_status: raw.active_status || (raw.amendment_status === 'in_force' ? 'active' : raw.amendment_status || 'active'),
      superseded_by_id: raw.superseded_by_id ?? null,
    },
    passages: Array.isArray(raw.passages) ? raw.passages : [],
  });
}
