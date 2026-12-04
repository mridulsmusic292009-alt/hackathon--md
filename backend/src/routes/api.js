import express from 'express';
import { z } from 'zod';
import { getAIMode, getAIUsageMetrics } from '../ai/provider.js';
import {
  getStoreMode,
  getDirectory,
  getAllLocalSources,
  getDomainsRegistry,
  getStatesRegistry,
  listSources,
} from '../rag/store.js';
import { processCitizenGuidance } from '../workflows/orchestrator.js';
import { generateDocumentDraft, SUPPORTED_DRAFT_TYPES } from '../workflows/drafter.js';
import { buildDocumentChecklist } from '../workflows/checklist.js';
import {
  getAllIndiaJurisdictions,
  getRecordedConflicts,
  getUniversalRegistryEntries,
} from '../knowledge/registry.js';
import { retrieveUniversalKnowledge } from '../knowledge/retriever.js';
import { discoverExternalOfficialSources } from '../knowledge/discovery.js';
import { getCoverageDashboard } from '../knowledge/coverage.js';
import {
  getIngestionStatus,
  ingestManualSource,
  runScheduledSyncCycle,
} from '../knowledge/ingestion.js';
import { getAIProvider } from '../ai/provider.js';
import { requireAdminAuth } from '../collection/security.js';
import { createAdminCollectionRouter } from './adminCollection.js';
import { createActionCentreRouter } from './actionCentre.js';
import { createExpansionRouter } from './expansion.js';
import { createGoogleAuthRouter } from './googleAuth.js';
import { createRetrievalPlanner } from '../retrieval/planner.js';
import { createHybridRetriever } from '../retrieval/hybridSearch.js';
import { createPassageRetriever } from '../retrieval/passageRetriever.js';
import {
  analyzeContradictionsAndFreshness,
  createCitationBuilder,
  createEvidenceValidator,
} from '../retrieval/evidenceEngine.js';
import { createExternalResearchProvider } from '../retrieval/externalResearch.js';
import { createRetrievalEvaluator } from '../retrieval/evaluator.js';

const retrievalPlanner = createRetrievalPlanner();
const hybridRetriever = createHybridRetriever();
const passageRetriever = createPassageRetriever();
const citationBuilder = createCitationBuilder();
const evidenceValidator = createEvidenceValidator();
const retrievalEvaluator = createRetrievalEvaluator({
  retriever: hybridRetriever,
  passageRetriever,
  citationBuilder,
  evidenceValidator,
});

export const apiRouter = express.Router();

const GuideRequestSchema = z.object({
  message: z.string().trim().min(2, 'Please describe your problem').max(3000),
  language: z.enum(['hi', 'hinglish', 'en']).optional(),
  jurisdiction_hint: z
    .object({
      state: z.string().max(80).nullable().optional(),
      district: z.string().max(80).nullable().optional(),
    })
    .optional(),
  session_context: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(1500),
      })
    )
    .max(8)
    .optional(),
  action_intent: z
    .enum(['new', 'explain_step', 'simpler', 'summarize', 'correct', 'add_detail', 'translate'])
    .optional(),
  response_mode: z.enum(['simple', 'detailed', 'quick_action']).optional(),
  previous_plan_summary: z.string().max(1000).optional(),
  intake_context: z
    .object({
      started_when: z.string().max(120).optional(),
      department_or_party: z.string().max(160).optional(),
      already_applied: z.string().max(60).optional(),
      written_response: z.string().max(60).optional(),
    })
    .optional(),
  bypass_emergency_card: z.boolean().optional(),
});

const DraftRequestSchema = z.object({
  draft_type: z.enum(SUPPORTED_DRAFT_TYPES),
  language: z.enum(['hi', 'hinglish', 'en']).default('hi'),
  details: z
    .object({
      applicantName: z.string().max(120).optional(),
      address: z.string().max(240).optional(),
      phone: z.string().max(30).optional(),
      referenceNumber: z.string().max(80).optional(),
      durationOrDate: z.string().max(80).optional(),
      problemDetails: z.string().max(1200).optional(),
      sellerName: z.string().max(160).optional(),
      employerName: z.string().max(160).optional(),
      departmentName: z.string().max(160).optional(),
      amount: z.string().max(40).optional(),
    })
    .optional(),
});

const ChecklistRequestSchema = z.object({
  domains: z.array(z.string().max(60)).max(10).optional().default([]),
  sub_issues: z.array(z.string().max(80)).max(10).optional().default([]),
  language: z.enum(['hi', 'hinglish', 'en']).optional().default('hi'),
});

apiRouter.get('/health', (_req, res) => {
  const domainsData = getDomainsRegistry();
  const universalEntries = getUniversalRegistryEntries({ includeHistorical: true, includeUnverified: true });
  const indiaJurisdictions = getAllIndiaJurisdictions().jurisdictions || [];
  res.json({
    ok: true,
    service: 'haq-backend',
    ai_mode: getAIMode(),
    rag_store: getStoreMode(),
    verified_jurisdictions: ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO'],
    domains_count: (domainsData.domains || []).length,
    sources_count: getAllLocalSources().length,
    directory_count: getDirectory().length,
    universal_knowledge: {
      total_registry_sources: universalEntries.length,
      tracked_jurisdictions_count: indiaJurisdictions.length,
      retrieval_engine: 'universal_hybrid_v3',
      part3_retrieval_engine: 'advanced_hybrid_part3a',
    },
    token_usage: getAIUsageMetrics(),
    privacy_policy: {
      stores_citizen_conversations: false,
      gemini_server_storage: false,
      pii_redaction_before_ai: true,
      redacted_request_logging: true,
    },
  });
});

apiRouter.get('/domains', (_req, res) => {
  res.json({
    ...getDomainsRegistry(),
    ...getStatesRegistry(),
  });
});

apiRouter.get('/sources', (req, res) => {
  const q = req.query.q ? String(req.query.q) : '';
  const jurisdiction = req.query.jurisdiction ? String(req.query.jurisdiction) : null;
  const docType = req.query.doc_type ? String(req.query.doc_type) : null;
  const domain = req.query.domain ? String(req.query.domain) : null;
  const includeUniversal = req.query.include_universal === 'true';
  const includeHistorical = req.query.include_historical === 'true';

  const sources = listSources({
    query: q,
    jurisdiction,
    docType,
    domain,
    includeUniversal,
    includeHistorical,
  });
  res.json({
    total: sources.length,
    sources,
  });
});

apiRouter.post('/checklist', (req, res) => {
  const parsed = ChecklistRequestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid checklist request',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }
  const items = buildDocumentChecklist({
    domains: parsed.data.domains,
    subIssues: parsed.data.sub_issues,
    language: parsed.data.language,
  });
  return res.json({ total: items.length, items });
});

apiRouter.post('/guide', async (req, res) => {
  const parsed = GuideRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid request payload',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }

  try {
    const result = await processCitizenGuidance({
      message: parsed.data.message,
      language: parsed.data.language,
      jurisdictionHint: parsed.data.jurisdiction_hint,
      sessionContext: parsed.data.session_context,
      actionIntent: parsed.data.action_intent || 'new',
      responseMode: parsed.data.response_mode || 'detailed',
      previousPlanSummary: parsed.data.previous_plan_summary || '',
      intakeContext: parsed.data.intake_context || {},
      bypassEmergencyCard: Boolean(parsed.data.bypass_emergency_card),
    });
    return res.json(result);
  } catch {
    return res.status(500).json({
      error: 'Unable to process guidance right now. In an emergency, call 112 or 181 directly.',
    });
  }
});

apiRouter.post('/draft', (req, res) => {
  const parsed = DraftRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid draft request',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }

  const draft = generateDocumentDraft({
    draftType: parsed.data.draft_type,
    language: parsed.data.language,
    details: parsed.data.details,
  });
  return res.json(draft);
});

apiRouter.get('/directory', (req, res) => {
  const state = String(req.query.state || 'uttar_pradesh').toLowerCase();
  const q = req.query.q ? String(req.query.q) : '';
  const category = req.query.category ? String(req.query.category) : null;
  const domain = req.query.domain ? String(req.query.domain) : null;
  const level = req.query.level ? String(req.query.level) : null;
  const emergencyOnly = req.query.emergency === 'true';

  const jurisdictionCodes =
    state === 'all' || state === 'uttar_pradesh' || state === 'up'
      ? ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO']
      : ['IN-CENTRAL'];

  const contacts = getDirectory({
    query: q,
    jurisdictionCodes,
    categories: category ? [category] : null,
    domains: domain ? [domain] : null,
    level,
    emergencyOnly,
  });

  res.json({
    jurisdiction_verified: state === 'uttar_pradesh' || state === 'up' || state === 'central' || state === 'all',
    total: contacts.length,
    contacts,
  });
});

// Universal Knowledge Engine v3 Endpoints (/api/v1/knowledge/*)
const KnowledgeSearchSchema = z.object({
  query: z.string().trim().min(2).max(1500),
  jurisdiction_codes: z.array(z.string().max(40)).max(20).optional().default(['IN-CENTRAL']),
  government_level: z.string().max(40).nullable().optional().default(null),
  doc_type: z.string().max(40).nullable().optional().default(null),
  subjects: z.array(z.string().max(60)).max(10).optional().default([]),
  include_historical: z.boolean().optional().default(false),
  include_unverified: z.boolean().optional().default(false),
  limit: z.number().int().min(1).max(25).optional().default(8),
});

const ManualSourceSchema = z.object({
  source_id: z.string().trim().min(4).max(80),
  source_name: z.string().trim().min(3).max(240),
  official_url: z.string().url(),
  issuing_authority: z.string().trim().min(2).max(180),
  government_level: z.enum(['central', 'state', 'ut', 'district', 'local', 'court_tribunal']).default('central'),
  jurisdiction_code: z.string().trim().min(2).max(40).default('IN-CENTRAL'),
  subjects: z.array(z.string().max(60)).min(1),
  doc_type: z.string().trim().min(2).max(40).default('notification'),
  publication_date: z.string().nullable().optional().default(null),
  effective_date: z.string().nullable().optional().default(null),
  content_en: z.string().trim().min(20).max(5000),
  content_hi_plain: z.string().max(5000).optional(),
  section_ref: z.string().max(240).optional().default(''),
});

apiRouter.get('/knowledge/sources', (req, res) => {
  const sources = getUniversalRegistryEntries({
    includeHistorical: req.query.include_historical !== 'false',
    includeUnverified: req.query.include_unverified !== 'false',
    jurisdiction: req.query.jurisdiction ? String(req.query.jurisdiction) : null,
    governmentLevel: req.query.government_level ? String(req.query.government_level) : null,
    subject: req.query.subject ? String(req.query.subject) : null,
    docType: req.query.doc_type ? String(req.query.doc_type) : null,
    activeStatus: req.query.active_status ? String(req.query.active_status) : null,
    query: req.query.q ? String(req.query.q) : '',
  });
  res.json({ total: sources.length, sources });
});

apiRouter.post('/knowledge/sources', requireAdminAuth, (req, res) => {
  const parsed = ManualSourceSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid universal source registration payload',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }
  try {
    const result = ingestManualSource(parsed.data);
    return res.status(result.action === 'created' ? 201 : 200).json(result);
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'Failed to register official source' });
  }
});

apiRouter.get('/knowledge/jurisdictions', (_req, res) => {
  res.json(getAllIndiaJurisdictions());
});

apiRouter.get('/knowledge/coverage', (_req, res) => {
  res.json(getCoverageDashboard());
});

apiRouter.post('/knowledge/search', (req, res) => {
  const parsed = KnowledgeSearchSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid knowledge search request',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }
  const result = retrieveUniversalKnowledge({
    query: parsed.data.query,
    jurisdictionCodes: parsed.data.jurisdiction_codes,
    governmentLevel: parsed.data.government_level,
    docType: parsed.data.doc_type,
    subjects: parsed.data.subjects,
    includeHistorical: parsed.data.include_historical,
    includeUnverified: parsed.data.include_unverified,
    limit: parsed.data.limit,
  });
  return res.json(result);
});

apiRouter.post('/knowledge/discover', async (req, res) => {
  const query = String(req.body?.query || '').trim();
  if (query.length < 2 || query.length > 1500) {
    return res.status(400).json({ error: 'Query must be between 2 and 1500 characters' });
  }
  const discovery = await discoverExternalOfficialSources({
    query,
    jurisdiction: req.body?.jurisdiction || null,
    language: req.body?.language || 'en',
    aiProvider: getAIProvider(),
  });
  return res.json(discovery);
});

apiRouter.post('/knowledge/ingest/run', requireAdminAuth, async (req, res) => {
  const dryRun = req.body?.dry_run !== false;
  const summary = await runScheduledSyncCycle({ dryRun });
  return res.json(summary);
});

apiRouter.get('/knowledge/ingest/status', requireAdminAuth, (_req, res) => {
  res.json(getIngestionStatus());
});

apiRouter.get('/knowledge/conflicts', (_req, res) => {
  const conflicts = getRecordedConflicts();
  res.json({ total: conflicts.length, conflicts });
});

// Protected Part 2A Administrative Collection & Monitoring Routes
apiRouter.use('/admin/collection', createAdminCollectionRouter());

// Part 3A Advanced Retrieval & Research Engine Endpoints (/api/v1/retrieval/*)
const Part3RetrievalSearchSchema = z.object({
  query: z.string().trim().min(2).max(1500),
  filters: z
    .object({
      jurisdiction_codes: z.array(z.string().max(40)).max(20).optional(),
      state: z.string().max(80).nullable().optional(),
      district: z.string().max(80).nullable().optional(),
      government_level: z.string().max(40).nullable().optional(),
      issuing_authority: z.string().max(160).nullable().optional(),
      department: z.string().max(160).nullable().optional(),
      doc_type: z.string().max(40).nullable().optional(),
      publication_date_from: z.string().max(30).nullable().optional(),
      publication_date_to: z.string().max(30).nullable().optional(),
      effective_date_from: z.string().max(30).nullable().optional(),
      effective_date_to: z.string().max(30).nullable().optional(),
      active_status: z.enum(['active', 'amended', 'superseded', 'repealed', 'all']).optional(),
      include_historical: z.boolean().optional().default(false),
      include_unverified: z.boolean().optional().default(false),
      authority_class: z.string().max(60).nullable().optional(),
      strict_jurisdiction: z.boolean().optional().default(true),
    })
    .optional()
    .default({}),
  page: z.number().int().min(1).max(100).optional().default(1),
  page_size: z.number().int().min(1).max(50).optional().default(8),
});

apiRouter.post('/retrieval/search', (req, res) => {
  const parsed = Part3RetrievalSearchSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid retrieval search request',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }

  const searchRes = hybridRetriever.search({
    query: parsed.data.query,
    filters: parsed.data.filters,
    page: parsed.data.page,
    pageSize: parsed.data.page_size,
  });
  const passages = passageRetriever.extractPassages({
    query: parsed.data.query,
    rankedResults: searchRes.items,
  });
  const { evidence, sanitization_warnings } = citationBuilder.build(passages);
  const validation = evidenceValidator.validate({
    evidence,
    citedSourceIds: evidence.map((e) => e.source_id),
    citedEvidenceIds: evidence.map((e) => e.evidence_id),
  });
  const contradictions = analyzeContradictionsAndFreshness({
    documents: searchRes.items.map((i) => i.document),
    query: parsed.data.query,
    targetJurisdictionCodes: parsed.data.filters.jurisdiction_codes || ['IN-CENTRAL'],
  });

  return res.json({
    query: searchRes.query,
    total: searchRes.total,
    page: searchRes.page,
    page_size: searchRes.page_size,
    total_pages: searchRes.total_pages,
    cache_hit: searchRes.cache_hit,
    evidence: validation.valid_evidence,
    validation,
    contradiction_report: contradictions,
    sanitization_warnings,
  });
});

apiRouter.post('/retrieval/research', async (req, res) => {
  const query = String(req.body?.query || '').trim();
  if (query.length < 2 || query.length > 1500) {
    return res.status(400).json({ error: 'Query must be between 2 and 1500 characters' });
  }

  const filters = req.body?.filters && typeof req.body.filters === 'object' ? req.body.filters : {};
  const plan = retrievalPlanner.plan({ query, filters });

  const itemMap = new Map();
  for (const sq of plan.sub_queries) {
    const subRes = hybridRetriever.search({ query: sq.query, filters: plan.metadata_filters, pageSize: 6 });
    for (const item of subRes.items) {
      const id = item.document.id || item.document.source_id;
      if (!itemMap.has(id) || item.total_score > itemMap.get(id).total_score) {
        itemMap.set(id, item);
      }
    }
  }
  const combinedRanked = Array.from(itemMap.values()).sort((a, b) => b.total_score - a.total_score);
  const passages = passageRetriever.extractPassages({ query, rankedResults: combinedRanked });
  const { evidence, sanitization_warnings } = citationBuilder.build(passages);
  const validation = evidenceValidator.validate({
    evidence,
    citedSourceIds: evidence.map((e) => e.source_id),
    citedEvidenceIds: evidence.map((e) => e.evidence_id),
  });
  const contradictionReport = analyzeContradictionsAndFreshness({
    documents: combinedRanked.map((r) => r.document),
    query,
    targetJurisdictionCodes: plan.metadata_filters.jurisdiction_codes || ['IN-CENTRAL'],
  });

  let externalResearch = null;
  if (req.body?.allow_external === true || plan.requires_external_research) {
    const ext = createExternalResearchProvider({ aiProvider: getAIProvider() });
    externalResearch = await ext.research({
      query,
      language: req.body?.language || 'en',
    });
  }

  return res.json({
    retrieval_plan: plan,
    evidence: validation.valid_evidence,
    validation,
    contradiction_report: contradictionReport,
    external_research: externalResearch,
    sanitization_warnings,
  });
});

apiRouter.get('/retrieval/evaluate', (_req, res) => {
  const report = retrievalEvaluator.evaluate();
  return res.json(report);
});

// Part 4A Reliable Answer & Decision Engine Endpoint
apiRouter.post('/decision/analyze', async (req, res) => {
  const parsed = GuideRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid decision analysis request',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
  }

  try {
    const result = await processCitizenGuidance({
      message: parsed.data.message,
      language: parsed.data.language,
      jurisdictionHint: parsed.data.jurisdiction_hint,
      sessionContext: parsed.data.session_context,
      actionIntent: parsed.data.action_intent || 'new',
      responseMode: parsed.data.response_mode || 'detailed',
      previousPlanSummary: parsed.data.previous_plan_summary || '',
      intakeContext: parsed.data.intake_context || {},
      bypassEmergencyCard: Boolean(parsed.data.bypass_emergency_card),
    });
    return res.json(result);
  } catch {
    return res.status(500).json({
      error: 'Unable to complete reliable decision analysis right now. In an emergency, call 112 or 181 directly.',
    });
  }
});

// Part 5A Citizen Action Centre Routes (/api/v1/action-centre/*)
apiRouter.use('/action-centre', createActionCentreRouter());

// Part 6A All-India Expansion, Multilingual, Voice & Readiness Routes (/api/v1/expansion/*)
apiRouter.use('/expansion', createExpansionRouter());

// Web Google OAuth Session Routes (/api/v1/auth/*)
apiRouter.use('/auth', createGoogleAuthRouter());
