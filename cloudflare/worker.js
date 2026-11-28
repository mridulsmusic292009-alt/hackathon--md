import { z } from 'zod';
import { getAIMode, getAIProvider, getAIUsageMetrics } from '../backend/src/ai/provider.js';
import {
  getAllLocalSources,
  getDirectory,
  getDomainsRegistry,
  getStatesRegistry,
  getStoreMode,
  listSources,
} from '../backend/src/rag/store.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';
import { generateDocumentDraft, SUPPORTED_DRAFT_TYPES } from '../backend/src/workflows/drafter.js';
import { buildDocumentChecklist } from '../backend/src/workflows/checklist.js';
import {
  getAllIndiaJurisdictions,
  getRecordedConflicts,
  getUniversalRegistryEntries,
} from '../backend/src/knowledge/registry.js';
import { retrieveUniversalKnowledge } from '../backend/src/knowledge/retriever.js';
import { getCoverageDashboard } from '../backend/src/knowledge/coverage.js';
import { createRetrievalPlanner } from '../backend/src/retrieval/planner.js';
import { createHybridRetriever } from '../backend/src/retrieval/hybridSearch.js';
import { createPassageRetriever } from '../backend/src/retrieval/passageRetriever.js';
import {
  analyzeContradictionsAndFreshness,
  createCitationBuilder,
  createEvidenceValidator,
} from '../backend/src/retrieval/evidenceEngine.js';
import { createExternalResearchProvider } from '../backend/src/retrieval/externalResearch.js';
import { createRetrievalEvaluator } from '../backend/src/retrieval/evaluator.js';
import {
  getDefaultActionCentreStore,
  hashOwnerToken,
} from '../backend/src/actionCentre/caseManager.js';
import { prepareCitizenDraft } from '../backend/src/actionCentre/draftEngine.js';
import { discoverAndAssessSchemes } from '../backend/src/actionCentre/schemeAssistance.js';
import { discoverVerifiedAuthorities } from '../backend/src/actionCentre/authorityDiscovery.js';
import { validateAndCreateReminder } from '../backend/src/actionCentre/reminders.js';
import { getDefaultStateExpansionRegistry } from '../backend/src/expansion/indiaJurisdictions.js';
import { evaluateMultilingualSupport } from '../backend/src/expansion/multilingualEngine.js';
import {
  buildLowBandwidthResponse,
  createSpeechOrchestrator,
} from '../backend/src/expansion/voiceAndBandwidth.js';
import { runSystemWideEvaluation } from '../backend/src/expansion/systemEvaluator.js';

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
const actionStore = getDefaultActionCentreStore();
const expansionRegistry = getDefaultStateExpansionRegistry();
const speechOrchestrator = createSpeechOrchestrator();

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
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(1500) }))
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

const Part3RetrievalSearchSchema = z.object({
  query: z.string().trim().min(2).max(1500),
  filters: z.record(z.any()).optional().default({}),
  page: z.number().int().min(1).max(100).optional().default(1),
  page_size: z.number().int().min(1).max(50).optional().default(8),
});

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Citizen-Token, X-Haq-Citizen-Token',
      ...extraHeaders,
    },
  });
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function getCitizenToken(request) {
  return (
    request.headers.get('x-haq-citizen-token') ||
    request.headers.get('x-citizen-token') ||
    ''
  ).trim();
}

function syncEnvToProcess(env) {
  if (!env) return;
  for (const key of ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_FALLBACK_MODEL', 'HAQ_DISABLE_LIVE_AI']) {
    if (typeof env[key] === 'string' && env[key].trim()) {
      process.env[key] = env[key].trim();
    }
  }
}

async function handleApi(request) {
  const url = new URL(request.url);
  const subPath = url.pathname.replace(/^\/api\/v1/, '') || '/';
  const method = request.method.toUpperCase();
  const q = url.searchParams;

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Citizen-Token, X-Haq-Citizen-Token',
      },
    });
  }

  if (method === 'GET' && subPath === '/health') {
    const domainsData = getDomainsRegistry();
    const universalEntries = getUniversalRegistryEntries({ includeHistorical: true, includeUnverified: true });
    const indiaJurisdictions = getAllIndiaJurisdictions().jurisdictions || [];
    return json({
      ok: true,
      service: 'haq-cloudflare-worker',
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
  }

  if (method === 'GET' && subPath === '/domains') {
    return json({ ...getDomainsRegistry(), ...getStatesRegistry() });
  }

  if (method === 'GET' && subPath === '/sources') {
    const sources = listSources({
      query: q.get('q') || '',
      jurisdiction: q.get('jurisdiction'),
      docType: q.get('doc_type'),
      domain: q.get('domain'),
      includeUniversal: q.get('include_universal') === 'true',
      includeHistorical: q.get('include_historical') === 'true',
    });
    return json({ total: sources.length, sources });
  }

  if (method === 'POST' && subPath === '/checklist') {
    const body = await readJsonBody(request);
    const parsed = ChecklistRequestSchema.safeParse(body || {});
    if (!parsed.success) return json({ error: 'Invalid checklist request' }, 400);
    const items = buildDocumentChecklist({
      domains: parsed.data.domains,
      subIssues: parsed.data.sub_issues,
      language: parsed.data.language,
    });
    return json({ total: items.length, items });
  }

  if (method === 'POST' && (subPath === '/guide' || subPath === '/decision/analyze')) {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'Invalid JSON request body.' }, 400);
    const parsed = GuideRequestSchema.safeParse(body);
    if (!parsed.success) {
      return json({
        error: 'Invalid request payload',
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      }, 400);
    }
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
    return json(result);
  }

  if (method === 'POST' && subPath === '/draft') {
    const body = await readJsonBody(request);
    const parsed = DraftRequestSchema.safeParse(body || {});
    if (!parsed.success) return json({ error: 'Invalid draft request' }, 400);
    return json(generateDocumentDraft({
      draftType: parsed.data.draft_type,
      language: parsed.data.language,
      details: parsed.data.details,
    }));
  }

  if (method === 'GET' && subPath === '/directory') {
    const state = String(q.get('state') || 'uttar_pradesh').toLowerCase();
    const category = q.get('category');
    const domain = q.get('domain');
    const jurisdictionCodes =
      state === 'all' || state === 'uttar_pradesh' || state === 'up'
        ? ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO']
        : ['IN-CENTRAL'];
    const contacts = getDirectory({
      query: q.get('q') || '',
      jurisdictionCodes,
      categories: category ? [category] : null,
      domains: domain ? [domain] : null,
      level: q.get('level'),
      emergencyOnly: q.get('emergency') === 'true',
    });
    return json({
      jurisdiction_verified: ['uttar_pradesh', 'up', 'central', 'all'].includes(state),
      total: contacts.length,
      contacts,
    });
  }

  if (method === 'GET' && subPath === '/knowledge/jurisdictions') {
    return json(getAllIndiaJurisdictions());
  }

  if (method === 'GET' && subPath === '/knowledge/coverage') {
    return json(getCoverageDashboard());
  }

  if (method === 'GET' && subPath === '/knowledge/conflicts') {
    const conflicts = getRecordedConflicts();
    return json({ total: conflicts.length, conflicts });
  }

  if (method === 'POST' && subPath === '/knowledge/search') {
    const body = await readJsonBody(request);
    const query = String(body?.query || '').trim();
    if (query.length < 2) return json({ error: 'Invalid knowledge search request' }, 400);
    return json(retrieveUniversalKnowledge({
      query,
      jurisdictionCodes: body?.jurisdiction_codes || ['IN-CENTRAL'],
      governmentLevel: body?.government_level || null,
      docType: body?.doc_type || null,
      subjects: body?.subjects || [],
      includeHistorical: Boolean(body?.include_historical),
      includeUnverified: Boolean(body?.include_unverified),
      limit: Number(body?.limit) || 8,
    }));
  }

  if (method === 'POST' && subPath === '/retrieval/search') {
    const body = await readJsonBody(request);
    const parsed = Part3RetrievalSearchSchema.safeParse(body || {});
    if (!parsed.success) return json({ error: 'Invalid retrieval search request' }, 400);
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
    return json({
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
  }

  if (method === 'POST' && subPath === '/retrieval/research') {
    const body = await readJsonBody(request);
    const query = String(body?.query || '').trim();
    if (query.length < 2) return json({ error: 'Query must be between 2 and 1500 characters' }, 400);
    const filters = body?.filters && typeof body.filters === 'object' ? body.filters : {};
    const plan = retrievalPlanner.plan({ query, filters });
    const itemMap = new Map();
    for (const sq of plan.sub_queries) {
      const subRes = hybridRetriever.search({ query: sq.query, filters: plan.metadata_filters, pageSize: 6 });
      for (const item of subRes.items) {
        const id = item.document.id || item.document.source_id;
        if (!itemMap.has(id) || item.total_score > itemMap.get(id).total_score) itemMap.set(id, item);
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
    if (body?.allow_external === true || plan.requires_external_research) {
      const ext = createExternalResearchProvider({ aiProvider: getAIProvider() });
      externalResearch = await ext.research({ query, language: body?.language || 'en' });
    }
    return json({
      retrieval_plan: plan,
      evidence: validation.valid_evidence,
      validation,
      contradiction_report: contradictionReport,
      external_research: externalResearch,
      sanitization_warnings,
    });
  }

  if (method === 'GET' && subPath === '/retrieval/evaluate') {
    return json(retrievalEvaluator.evaluate());
  }

  // Action Centre routes
  if (method === 'POST' && subPath === '/action-centre/schemes/assist') {
    const body = await readJsonBody(request);
    return json(discoverAndAssessSchemes({
      query: String(body?.query || '').trim(),
      jurisdictionCodes: Array.isArray(body?.jurisdiction_codes) && body.jurisdiction_codes.length > 0
        ? body.jurisdiction_codes.map(String)
        : ['IN-CENTRAL', 'IN-UP'],
      citizenProfile: body?.citizen_profile && typeof body.citizen_profile === 'object' ? body.citizen_profile : {},
      language: body?.language === 'hi' || body?.language === 'hinglish' ? body.language : 'en',
      limit: Number(body?.limit) || 6,
    }));
  }

  if (method === 'GET' && subPath === '/action-centre/authorities') {
    return json(discoverVerifiedAuthorities({
      query: q.get('q') || '',
      state: q.get('state') || 'uttar_pradesh',
      category: q.get('category'),
      domain: q.get('domain'),
      level: q.get('level'),
      language: q.get('language') === 'hi' || q.get('language') === 'hinglish' ? q.get('language') : 'en',
    }));
  }

  if (method === 'POST' && subPath === '/action-centre/drafts/prepare') {
    const body = await readJsonBody(request);
    const token = getCitizenToken(request);
    const ownerKey = token.length >= 16 ? hashOwnerToken(token) : null;
    const caseId = body?.case_id ? String(body.case_id) : null;
    try {
      return json(prepareCitizenDraft({
        draftType: body?.draft_type,
        language: body?.language || 'en',
        details: body?.details || {},
        caseId,
        ownerKey,
        store: ownerKey && caseId ? actionStore : null,
      }));
    } catch (err) {
      return json({ error: err?.message || 'Unable to prepare draft' }, 400);
    }
  }

  if (subPath.startsWith('/action-centre/cases')) {
    const token = getCitizenToken(request);
    if (token.length < 16) return json({ error: 'Citizen token required' }, 401);
    const ownerKey = hashOwnerToken(token);
    if (method === 'GET' && subPath === '/action-centre/cases') {
      const cases = actionStore.listCases(ownerKey);
      return json({ total: cases.length, cases });
    }
    if (method === 'POST' && subPath === '/action-centre/cases') {
      const body = await readJsonBody(request);
      try {
        return json({ case: actionStore.createCase(ownerKey, body || {}) }, 201);
      } catch (err) {
        return json({ error: err?.message || 'Invalid case payload' }, 400);
      }
    }
    const remMatch = subPath.match(/^\/action-centre\/cases\/([^/]+)\/reminders$/);
    if (method === 'POST' && remMatch) {
      const body = await readJsonBody(request);
      try {
        const reminder = validateAndCreateReminder(actionStore, ownerKey, decodeURIComponent(remMatch[1]), body || {});
        return json({ reminder }, 201);
      } catch (err) {
        return json({ error: err?.message || 'Invalid reminder' }, 400);
      }
    }
    const caseMatch = subPath.match(/^\/action-centre\/cases\/([^/]+)$/);
    if (caseMatch) {
      const caseId = decodeURIComponent(caseMatch[1]);
      if (method === 'GET') {
        const found = actionStore.getCase(ownerKey, caseId);
        return found ? json({ case: found }) : json({ error: 'Case not found' }, 404);
      }
      if (method === 'PATCH') {
        const body = await readJsonBody(request);
        const updated = actionStore.updateCase(ownerKey, caseId, body || {});
        return updated ? json({ case: updated }) : json({ error: 'Case not found' }, 404);
      }
    }
  }

  // Expansion routes
  if (method === 'GET' && subPath === '/expansion/jurisdictions') {
    const all = expansionRegistry.listAllJurisdictions();
    const page = Number(q.get('page')) || 1;
    const pageSize = Number(q.get('page_size')) || 20;
    const compact = q.get('compact') === 'true';
    if (q.get('page') || q.get('page_size') || q.get('compact')) {
      return json(buildLowBandwidthResponse(all, { page, pageSize, compact, isPrivate: false }), 200, {
        'Cache-Control': 'public, max-age=300',
      });
    }
    return json({ total: all.length, cache_policy: 'public_safe_only', jurisdictions: all }, 200, {
      'Cache-Control': 'public, max-age=300',
    });
  }

  if (method === 'GET' && subPath === '/expansion/coverage') {
    return json(expansionRegistry.getAllIndiaCoverageReport(), 200, { 'Cache-Control': 'public, max-age=300' });
  }

  if (method === 'GET' && subPath === '/expansion/languages') {
    return json(evaluateMultilingualSupport(), 200, { 'Cache-Control': 'public, max-age=300' });
  }

  if (method === 'GET' && subPath === '/expansion/voice/capabilities') {
    return json(speechOrchestrator.getCapabilities(), 200, { 'Cache-Control': 'public, max-age=300' });
  }

  if (method === 'POST' && subPath === '/expansion/voice/transcribe') {
    const body = await readJsonBody(request);
    return json(await speechOrchestrator.transcribe({
      audioBase64: body?.audio_base64 || '',
      audioBytes: Number(body?.audio_bytes) || 0,
      language: body?.language || 'hi',
    }));
  }

  if (method === 'GET' && subPath === '/expansion/evaluate') {
    return json(await runSystemWideEvaluation());
  }

  // Return pure local/Cloudflare status for /firebase/status so UI shows Local Guest Mode cleanly
  if (method === 'GET' && subPath === '/firebase/status') {
    return json({
      ok: true,
      firebase: { configured: false, authRequired: false, projectId: null },
      repositoryMode: 'cloudflare-local',
      conversationStorageEnabled: false,
      storagePolicy: 'local-only',
    });
  }

  return json({ error: `Not found: ${method} ${subPath}` }, 404);
}

export default {
  async fetch(request, env) {
    syncEnvToProcess(env);
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request);
      } catch {
        return json({
          error: 'Internal server error. In an emergency, call 112 or 181 directly.',
        }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
