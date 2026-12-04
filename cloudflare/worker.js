import crypto from 'node:crypto';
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
import { validateSafeSourceUrl } from '../backend/src/collection/security.js';
import {
  CollectionSourceSchema,
  classifyJurisdictionFromSource,
} from '../backend/src/collection/sourceRegistry.js';
import { getDefaultCollectionStorage } from '../backend/src/collection/storage.js';
import { SourceMonitor } from '../backend/src/collection/pipeline.js';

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
const collectionStorage = getDefaultCollectionStorage();
const collectionMonitor = new SourceMonitor({ storage: collectionStorage });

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
  filters: z.record(z.string(), z.any()).optional().default({}),
  page: z.number().int().min(1).max(100).optional().default(1),
  page_size: z.number().int().min(1).max(50).optional().default(8),
});

const MAX_JSON_BODY_BYTES = 65536;
const GENERAL_RATE_LIMIT_MAX = 60;
const AI_RATE_LIMIT_MAX = 25;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const AI_RATE_LIMITED_PATHS = new Set(['/guide', '/decision/analyze', '/retrieval/research']);
// shortcut: per-isolate Map counter; enforce globally with Cloudflare WAF Rate Limiting rules in production
const isolateRateBuckets = new Map();

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function resolveCorsOrigin(request, env, url) {
  const origin = (request?.headers?.get('origin') || '').trim();
  if (!origin) return null;
  const allowed = new Set([url.origin]);
  const extra = String(env?.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const item of extra) allowed.add(item);
  return allowed.has(origin) ? origin : null;
}

function isCsrfOriginValid(request, env, url, method) {
  const upper = String(method || 'GET').toUpperCase();
  if (upper === 'GET' || upper === 'HEAD' || upper === 'OPTIONS') return true;

  const secFetchSite = (request?.headers?.get('sec-fetch-site') || '').trim().toLowerCase();
  if (secFetchSite === 'cross-site') return false;

  const allowed = new Set([url.origin]);
  const extra = String(env?.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const item of extra) allowed.add(item);

  const origin = (request?.headers?.get('origin') || '').trim();
  if (origin) return allowed.has(origin);

  const referer = (request?.headers?.get('referer') || '').trim();
  if (referer) {
    try {
      return allowed.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  return true;
}

function corsHeadersFor(corsOrigin) {
  if (!corsOrigin) return {};
  return {
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Citizen-Token, X-Haq-Citizen-Token, X-Admin-Token',
    'Access-Control-Allow-Credentials': 'true',
    Vary: 'Origin',
  };
}

async function checkRateLimit(request, subPath, db = null) {
  const ip = (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for') ||
    'unknown'
  ).split(',')[0].trim();
  const isAi = AI_RATE_LIMITED_PATHS.has(subPath);
  const limit = isAi ? AI_RATE_LIMIT_MAX : GENERAL_RATE_LIMIT_MAX;
  const key = `${isAi ? 'ai' : 'gen'}:${ip}`;
  const now = Date.now();

  if (db) {
    try {
      const row = await db
        .prepare(
          `INSERT INTO rate_limits (bucket_key, window_start, count) VALUES (?, ?, 1)
           ON CONFLICT(bucket_key) DO UPDATE SET
             count = CASE WHEN (? - rate_limits.window_start) >= ? THEN 1 ELSE rate_limits.count + 1 END,
             window_start = CASE WHEN (? - rate_limits.window_start) >= ? THEN ? ELSE rate_limits.window_start END
           RETURNING count`
        )
        .bind(key, now, now, RATE_LIMIT_WINDOW_MS, now, RATE_LIMIT_WINDOW_MS, now)
        .first();
      if (row && typeof row.count !== 'undefined') {
        return Number(row.count) <= limit;
      }
    } catch {
      // Fallback to isolate counter if rate_limits table is not yet migrated
    }
  }

  let bucket = isolateRateBuckets.get(key);
  if (!bucket || now - bucket.windowStart >= RATE_LIMIT_WINDOW_MS) {
    bucket = { windowStart: now, count: 0 };
  }
  bucket.count += 1;
  isolateRateBuckets.set(key, bucket);
  if (isolateRateBuckets.size > 2000) {
    for (const [k, v] of isolateRateBuckets.entries()) {
      if (now - v.windowStart >= RATE_LIMIT_WINDOW_MS) isolateRateBuckets.delete(k);
    }
  }
  return bucket.count <= limit;
}

function safeClientError(err, fallback = 'Unable to process request.') {
  if (err?.name === 'ZodError' || (Array.isArray(err?.issues) && err.issues.length > 0)) {
    const first = err.issues?.[0];
    const field = Array.isArray(first?.path) && first.path.length > 0 ? String(first.path[0]) : '';
    return field ? `Please enter a valid value for ${field}.` : fallback;
  }
  const msg = String(err?.message || '').trim();
  if (!msg || /sql|d1|sqlite|syntax|stack|enoent|econn|internal/i.test(msg)) {
    return fallback;
  }
  return msg;
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

async function readJsonBody(request, maxBytes = MAX_JSON_BODY_BYTES) {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { __tooLarge: true };
  }
  try {
    const text = await request.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      return { __tooLarge: true };
    }
    if (!text.trim()) return null;
    return JSON.parse(text);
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
  for (const key of ['GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_FALLBACK_MODEL', 'HAQ_DISABLE_LIVE_AI', 'HAQ_ADMIN_TOKEN']) {
    if (typeof env[key] === 'string' && env[key].trim()) {
      process.env[key] = env[key].trim();
    }
  }
}

function constantTimeEqual(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (!s1 || s1.length !== s2.length) return false;
  let diff = 0;
  for (let i = 0; i < s1.length; i += 1) {
    diff |= s1.charCodeAt(i) ^ s2.charCodeAt(i);
  }
  return diff === 0;
}

function checkAdminAuth(request) {
  const configuredToken = (process.env.HAQ_ADMIN_TOKEN || '').trim();
  if (!configuredToken) {
    return json({ error: 'Administrative collection endpoints are disabled until HAQ_ADMIN_TOKEN is configured.' }, 503);
  }
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = (request.headers.get('x-admin-token') || '').trim();
  const provided = bearer || headerToken;
  if (!constantTimeEqual(provided, configuredToken)) {
    return json({ error: 'Unauthorized: valid admin credentials required for source management and ingestion.' }, 401);
  }
  return null;
}

let adminHydrated = false;

async function ensureAdminHydrated(db) {
  if (adminHydrated || !db) return;
  try {
    const row = await db.prepare("SELECT value_json FROM admin_state WHERE key = 'collection_snapshot'").first();
    if (row?.value_json) {
      const data = JSON.parse(row.value_json);
      for (const s of data.sources || []) collectionStorage.sources.set(s.source_id, s);
      for (const d of data.documents || []) collectionStorage.documents.set(d.document_id, d);
      for (const [docId, vers] of Object.entries(data.document_versions || {})) {
        collectionStorage.documentVersions.set(docId, vers);
      }
      collectionStorage.ingestionJobs = data.ingestion_jobs || [];
      collectionStorage.sourceChangeHistory = data.source_change_history || [];
    }
    adminHydrated = true;
  } catch {
    // non-fatal if table empty or unavailable
  }
}

async function persistAdminSnapshot(db) {
  if (!db) return;
  const payload = JSON.stringify({
    sources: Array.from(collectionStorage.sources.values()),
    documents: Array.from(collectionStorage.documents.values()),
    document_versions: Object.fromEntries(collectionStorage.documentVersions.entries()),
    ingestion_jobs: collectionStorage.ingestionJobs.slice(0, 200),
    source_change_history: collectionStorage.sourceChangeHistory.slice(0, 200),
  });
  await db
    .prepare('INSERT OR REPLACE INTO admin_state (key, value_json, updated_at) VALUES (?, ?, ?)')
    .bind('collection_snapshot', payload, new Date().toISOString())
    .run();
}

async function d1ListCases(db, ownerKey) {
  if (!db) return actionStore.listCases(ownerKey);
  const res = await db
    .prepare('SELECT data_json FROM citizen_cases WHERE owner_key = ? ORDER BY updated_at DESC')
    .bind(ownerKey)
    .all();
  return (res.results || []).map((r) => JSON.parse(r.data_json));
}

async function d1GetCase(db, ownerKey, caseId) {
  if (!db) return actionStore.getCase(ownerKey, caseId);
  const row = await db
    .prepare('SELECT data_json FROM citizen_cases WHERE case_id = ? AND owner_key = ?')
    .bind(caseId, ownerKey)
    .first();
  if (!row?.data_json) return null;
  const parsed = JSON.parse(row.data_json);
  actionStore.cases.set(caseId, { ...parsed, owner_key: ownerKey });
  return parsed;
}

async function d1UpsertCase(db, ownerKey, caseObj) {
  if (!db || !caseObj?.case_id) return;
  await db
    .prepare('INSERT OR REPLACE INTO citizen_cases (case_id, owner_key, data_json, updated_at) VALUES (?, ?, ?, ?)')
    .bind(caseObj.case_id, ownerKey, JSON.stringify(caseObj), caseObj.updated_at || new Date().toISOString())
    .run();
}

async function d1DeleteCase(db, ownerKey, caseId) {
  actionStore.cases.delete(caseId);
  if (!db) return true;
  const res = await db
    .prepare('DELETE FROM citizen_cases WHERE case_id = ? AND owner_key = ?')
    .bind(caseId, ownerKey)
    .run();
  return (res.meta?.changes || 0) > 0;
}

function getSessionSecret(env) {
  return (env?.AUTH_SESSION_SECRET || env?.HAQ_ADMIN_TOKEN || '').trim();
}

function signSessionToken(payloadObj, secret) {
  if (!secret) return '';
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token, secret) {
  if (!secret || !token || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  if (!constantTimeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (data?.exp && Date.now() > Number(data.exp)) return null;
    return data;
  } catch {
    return null;
  }
}

function getCookieValue(request, name) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return '';
}

function getGoogleSession(request, env) {
  const cookieVal = getCookieValue(request, 'haq_session');
  if (!cookieVal) return null;
  return verifySessionToken(cookieVal, getSessionSecret(env));
}

function sanitizeReturnTo(raw) {
  const value = String(raw || '').trim();
  if (!value || value.startsWith('//') || !/^\/[a-zA-Z0-9/_-]*$/.test(value)) {
    return '/';
  }
  return value;
}

function sessionCookieHeader(token, maxAgeSeconds, isHttps) {
  const parts = [
    `haq_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function oauthStateCookieHeader(nonce, maxAgeSeconds, isHttps) {
  const parts = [
    `haq_oauth_state=${encodeURIComponent(nonce)}`,
    'Path=/api/v1/auth/google/callback',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const subPath = url.pathname.replace(/^\/api\/v1/, '') || '/';
  const method = request.method.toUpperCase();
  const corsOrigin = resolveCorsOrigin(request, env, url);

  const response = await handleApiInner(request, env, url, subPath, method);
  if (!corsOrigin) return response;
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(corsHeadersFor(corsOrigin))) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function handleApiInner(request, env, url, subPath, method) {
  const q = url.searchParams;

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...SECURITY_HEADERS,
      },
    });
  }

  if (!(await checkRateLimit(request, subPath, env?.DB || null))) {
    return json({ error: 'Too many requests. Please wait briefly and try again.' }, 429);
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
      d1_persistence: Boolean(env?.DB),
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
    const session = getGoogleSession(request, env);
    const ownerKey = session?.sub ? hashOwnerToken(`google:${session.sub}`) : null;
    const caseId = body?.case_id ? String(body.case_id) : null;
    const db = env?.DB || null;
    if (ownerKey && caseId) {
      await d1GetCase(db, ownerKey, caseId);
    }
    try {
      const prepared = prepareCitizenDraft({
        draftType: body?.draft_type,
        language: body?.language || 'en',
        details: body?.details || {},
        caseId,
        ownerKey,
        store: ownerKey && caseId ? actionStore : null,
      });
      if (ownerKey && caseId) {
        const updated = actionStore.getCase(ownerKey, caseId);
        if (updated) await d1UpsertCase(db, ownerKey, updated);
      }
      return json(prepared);
    } catch (err) {
      return json({ error: err?.message || 'Unable to prepare draft' }, 400);
    }
  }

  if (method === 'GET' && subPath === '/auth/me') {
    const session = getGoogleSession(request, env);
    const googleConfigured = Boolean(env?.GOOGLE_CLIENT_ID && env?.GOOGLE_CLIENT_SECRET && getSessionSecret(env));
    return json({
      authenticated: Boolean(session?.sub),
      googleConfigured,
      user: session?.sub
        ? {
            sub: session.sub,
            email: session.email || null,
            name: session.name || null,
            picture: session.picture || null,
          }
        : null,
    });
  }

  if (method === 'POST' && subPath === '/auth/logout') {
    if (!isCsrfOriginValid(request, env, url, method)) {
      return json({ error: 'Cross-origin state-changing request blocked.', code: 'CSRF_ORIGIN_MISMATCH' }, 403);
    }
    const isHttps = url.protocol === 'https:';
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        ...SECURITY_HEADERS,
        'Set-Cookie': sessionCookieHeader('', 0, isHttps),
      },
    });
  }

  if (method === 'GET' && subPath === '/auth/google/start') {
    const clientId = (env?.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (env?.GOOGLE_CLIENT_SECRET || '').trim();
    const sessionSecret = getSessionSecret(env);
    if (!clientId || !clientSecret || !sessionSecret) {
      return json({
        error: 'Google sign-in is temporarily unavailable.',
      }, 503);
    }
    const isHttps = url.protocol === 'https:';
    const nonce = crypto.randomBytes(16).toString('hex');
    const returnTo = sanitizeReturnTo(q.get('return_to'));
    const mode = q.get('mode') === 'popup' ? 'popup' : 'redirect';
    const redirectUri = `${url.origin}/api/v1/auth/google/callback`;
    const state = signSessionToken(
      { nonce, returnTo, mode, exp: Date.now() + 10 * 60 * 1000 },
      sessionSecret
    );
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('prompt', 'select_account');
    return new Response(null, {
      status: 302,
      headers: {
        Location: authUrl.toString(),
        ...SECURITY_HEADERS,
        'Set-Cookie': oauthStateCookieHeader(nonce, 600, isHttps),
      },
    });
  }

  if (method === 'GET' && subPath === '/auth/google/callback') {
    const clientId = (env?.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (env?.GOOGLE_CLIENT_SECRET || '').trim();
    const sessionSecret = getSessionSecret(env);
    const isHttps = url.protocol === 'https:';
    const clearOauthCookie = oauthStateCookieHeader('', 0, isHttps);
    const code = q.get('code') || '';
    const state = q.get('state') || '';
    const cookieNonce = getCookieValue(request, 'haq_oauth_state');
    const verifiedState = verifySessionToken(state, sessionSecret);
    const returnTo = sanitizeReturnTo(verifiedState?.returnTo);
    const mode = verifiedState?.mode === 'popup' ? 'popup' : 'redirect';
    const csrfOk = Boolean(verifiedState?.nonce && cookieNonce && constantTimeEqual(cookieNonce, verifiedState.nonce));
    if (!clientId || !clientSecret || !sessionSecret || !code || !csrfOk) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: `${url.origin}${returnTo}?auth=error`,
          ...SECURITY_HEADERS,
          'Set-Cookie': clearOauthCookie,
        },
      });
    }
    const redirectUri = `${url.origin}/api/v1/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: `${url.origin}${returnTo}?auth=error`,
          ...SECURITY_HEADERS,
          'Set-Cookie': clearOauthCookie,
        },
      });
    }
    const tokenData = await tokenRes.json();
    const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userRes.ok) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: `${url.origin}${returnTo}?auth=error`,
          ...SECURITY_HEADERS,
          'Set-Cookie': clearOauthCookie,
        },
      });
    }
    const profile = await userRes.json();
    if (!profile?.sub) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: `${url.origin}${returnTo}?auth=error`,
          ...SECURITY_HEADERS,
          'Set-Cookie': clearOauthCookie,
        },
      });
    }
    if (env?.DB) {
      await env.DB
        .prepare('INSERT OR REPLACE INTO google_users (sub, email, name, picture, updated_at) VALUES (?, ?, ?, ?, ?)')
        .bind(profile.sub, profile.email || '', profile.name || '', profile.picture || '', new Date().toISOString())
        .run();
    }
    const sessionToken = signSessionToken(
      {
        sub: profile.sub,
        email: profile.email || null,
        name: profile.name || null,
        picture: profile.picture || null,
        exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
      },
      sessionSecret
    );
    const successUrl = `${url.origin}${returnTo}?auth=success`;
    const headers = new Headers({
      ...SECURITY_HEADERS,
    });
    headers.append('Set-Cookie', sessionCookieHeader(sessionToken, 30 * 24 * 60 * 60, isHttps));
    headers.append('Set-Cookie', clearOauthCookie);
    if (mode === 'popup') {
      headers.set('Content-Type', 'text/html; charset=utf-8');
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>Signed in</title></head><body><script>try{if(window.opener){window.opener.postMessage({type:'haq:google-auth-success'},window.location.origin);window.close();}else{window.location.replace(${JSON.stringify(successUrl)});}}catch(e){window.location.replace(${JSON.stringify(successUrl)});}</script><p>Signed in with Google. You may close this window.</p></body></html>`;
      return new Response(html, { status: 200, headers });
    }
    headers.set('Location', successUrl);
    return new Response(null, {
      status: 302,
      headers,
    });
  }

  if (subPath.startsWith('/action-centre/cases')) {
    if (!isCsrfOriginValid(request, env, url, method)) {
      return json({ error: 'Cross-origin state-changing request blocked.', code: 'CSRF_ORIGIN_MISMATCH' }, 403);
    }
    const session = getGoogleSession(request, env);
    if (!session?.sub) {
      return json(
        { error: 'Sign in with Google is required to access or save private cloud cases.', code: 'GOOGLE_AUTH_REQUIRED' },
        401,
      );
    }
    const ownerKey = hashOwnerToken(`google:${session.sub}`);
    const db = env?.DB || null;
    if (method === 'GET' && subPath === '/action-centre/cases') {
      const cases = await d1ListCases(db, ownerKey);
      return json({ total: cases.length, cases });
    }
    if (method === 'POST' && subPath === '/action-centre/cases') {
      const body = await readJsonBody(request);
      if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
      try {
        const created = actionStore.createCase(ownerKey, body || {});
        await d1UpsertCase(db, ownerKey, created);
        return json({ case: created }, 201);
      } catch (err) {
        return json({ error: safeClientError(err, 'Invalid case details.') }, 400);
      }
    }
    if (method === 'POST' && subPath === '/action-centre/cases/sync') {
      const body = await readJsonBody(request);
      if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
      try {
        const existing = await d1ListCases(db, ownerKey);
        const synced = actionStore.syncGuestCases(ownerKey, body?.cases, existing);
        for (const record of synced.upserted) {
          await d1UpsertCase(db, ownerKey, record);
        }
        const cases = await d1ListCases(db, ownerKey);
        return json({
          synced_count: synced.synced_count,
          skipped_count: synced.skipped_count,
          results: synced.results,
          cases,
        });
      } catch (err) {
        return json({ error: safeClientError(err, 'Invalid guest cases payload.') }, 400);
      }
    }
    const remMatch = subPath.match(/^\/action-centre\/cases\/([^/]+)\/reminders$/);
    if (method === 'POST' && remMatch) {
      const caseId = decodeURIComponent(remMatch[1]);
      await d1GetCase(db, ownerKey, caseId);
      const body = await readJsonBody(request);
      if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
      try {
        const reminder = validateAndCreateReminder(ownerKey, caseId, body || {}, actionStore);
        if (!reminder) return json({ error: 'Case not found' }, 404);
        const updated = actionStore.getCase(ownerKey, caseId);
        await d1UpsertCase(db, ownerKey, updated);
        return json({ reminder }, 201);
      } catch (err) {
        return json({ error: err?.message || 'Invalid reminder' }, err?.statusCode || 400);
      }
    }
    const caseMatch = subPath.match(/^\/action-centre\/cases\/([^/]+)$/);
    if (caseMatch) {
      const caseId = decodeURIComponent(caseMatch[1]);
      if (method === 'GET') {
        const found = await d1GetCase(db, ownerKey, caseId);
        return found ? json({ case: found }) : json({ error: 'Case not found' }, 404);
      }
      if (method === 'PATCH') {
        await d1GetCase(db, ownerKey, caseId);
        const body = await readJsonBody(request);
        if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
        const updated = actionStore.updateCase(ownerKey, caseId, body || {});
        if (!updated) return json({ error: 'Case not found' }, 404);
        await d1UpsertCase(db, ownerKey, updated);
        return json({ case: updated });
      }
      if (method === 'DELETE') {
        const deleted = await d1DeleteCase(db, ownerKey, caseId);
        return deleted ? json({ deleted: true, case_id: caseId }) : json({ error: 'Case not found' }, 404);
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
    if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
    return json(await speechOrchestrator.transcribe({
      audioBase64: body?.audio_base64 || '',
      audioBytes: Number(body?.audio_bytes) || 0,
      language: body?.language || 'hi',
    }));
  }

  if (method === 'GET' && subPath === '/expansion/evaluate') {
    return json(await runSystemWideEvaluation());
  }

  // Admin Collection & Monitoring routes (/api/v1/admin/collection/*)
  if (subPath.startsWith('/admin/collection')) {
    const authErr = checkAdminAuth(request);
    if (authErr) return authErr;
    const db = env?.DB || null;
    await ensureAdminHydrated(db);

    if (method === 'GET' && subPath === '/admin/collection/sources') {
      const sources = collectionStorage.listSources({
        activeOnly: q.get('active_only') === 'true',
        jurisdictionCode: q.get('jurisdiction_code') || null,
      });
      return json({ total: sources.length, sources });
    }

    if (method === 'POST' && subPath === '/admin/collection/sources') {
      const body = await readJsonBody(request);
      if (body?.__tooLarge) return json({ error: 'Request payload too large (max 64KB).' }, 413);
      const parsed = CollectionSourceSchema.safeParse(body || {});
      if (!parsed.success) {
        return json({
          error: 'Invalid collection source payload',
          details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        }, 400);
      }
      const urlCheck = await validateSafeSourceUrl(parsed.data.official_url, {
        allowLocalhostForTests: false,
        requireOfficialDomain: true,
      });
      if (!urlCheck.valid) {
        return json({ error: `Source URL rejected by security policy (${urlCheck.reason})` }, 400);
      }
      const juris = classifyJurisdictionFromSource(parsed.data);
      if (!juris.valid) {
        return json({ error: `Invalid jurisdiction metadata (${juris.jurisdiction_code})` }, 400);
      }
      const saved = await collectionStorage.upsertSource({
        ...parsed.data,
        jurisdiction_code: juris.jurisdiction_code,
        government_level: juris.government_level,
        state: juris.state,
        district: juris.district,
      });
      await persistAdminSnapshot(db);
      return json({ source: saved }, 201);
    }

    if (method === 'GET' && subPath === '/admin/collection/documents') {
      const documents = collectionStorage.listDocuments({
        sourceId: q.get('source_id') || null,
        jurisdictionCode: q.get('jurisdiction_code') || null,
      });
      return json({ total: documents.length, documents });
    }

    const docVerMatch = subPath.match(/^\/admin\/collection\/documents\/([^/]+)\/versions$/);
    if (method === 'GET' && docVerMatch) {
      const documentId = decodeURIComponent(docVerMatch[1]);
      const versions = collectionStorage.getDocumentVersions(documentId);
      return json({ document_id: documentId, total: versions.length, versions });
    }

    const ingestMatch = subPath.match(/^\/admin\/collection\/ingest\/([^/]+)$/);
    if (method === 'POST' && ingestMatch) {
      const outcome = await collectionMonitor.reprocessSource(decodeURIComponent(ingestMatch[1]), {
        allowLocalhostForTests: false,
        requireOfficialDomain: true,
      });
      await persistAdminSnapshot(db);
      return json(outcome, outcome.ok ? 200 : 422);
    }

    if (method === 'POST' && subPath === '/admin/collection/monitor/run') {
      const summary = await collectionMonitor.runScheduledMonitoring({
        allowLocalhostForTests: false,
        requireOfficialDomain: true,
      });
      await persistAdminSnapshot(db);
      return json(summary);
    }

    const retryMatch = subPath.match(/^\/admin\/collection\/jobs\/([^/]+)\/retry$/);
    if (method === 'POST' && retryMatch) {
      try {
        const outcome = await collectionMonitor.retryFailedJob(decodeURIComponent(retryMatch[1]), {
          allowLocalhostForTests: false,
          requireOfficialDomain: true,
        });
        await persistAdminSnapshot(db);
        return json(outcome, outcome.ok ? 200 : 422);
      } catch (err) {
        return json({ error: err?.message || 'Job not found' }, 404);
      }
    }

    if (method === 'GET' && subPath === '/admin/collection/jobs') {
      const jobs = collectionMonitor.getJobHistory();
      return json({ total: jobs.length, jobs });
    }

    if (method === 'GET' && subPath === '/admin/collection/coverage') {
      return json(collectionStorage.getCoverageMetadata());
    }
  }

  return json({ error: `Not found: ${method} ${subPath}` }, 404);
}

export default {
  async fetch(request, env) {
    syncEnvToProcess(env);
    const url = new URL(request.url);
    if (url.pathname === '/privacy') {
      return new Response(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Privacy Policy — Haq (हक़)</title><style>body{font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1f2937}h1{color:#c2410c}</style></head><body><h1>Privacy Policy — Haq (हक़)</h1><p><strong>Effective Date:</strong> November 2026</p><p>Haq is a multilingual Indian citizen guidance and legal-information navigation platform.</p><h2>1. Information We Collect</h2><ul><li><strong>Public Search & Guidance:</strong> No sign-in is required. Citizen queries are not stored on our servers, and sensitive identifiers (Aadhaar, phone numbers, PAN, bank accounts) are redacted before AI processing.</li><li><strong>Google Sign-In (Optional, for Saved Cases):</strong> When you choose <em>Continue with Google</em>, we receive your Google account ID (<code>sub</code>), name, email address, and profile photo solely to identify your private case workspace.</li><li><strong>Saved Cases & Documents:</strong> Cases, checklists, and reminders you save while signed in are stored privately in Cloudflare D1, isolated to your account ID.</li></ul><h2>2. Data Sharing & Security</h2><p>We never sell, rent, or share your personal information or saved cases with third parties or other users. Sessions use signed <code>HttpOnly</code> cookies over HTTPS.</p><h2>3. Contact & Deletion</h2><p>You may delete your saved cases anytime inside the app or contact <a href="mailto:mridulsmusic292009@gmail.com">mridulsmusic292009@gmail.com</a> for account data removal.</p></body></html>`,
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', ...SECURITY_HEADERS } }
      );
    }
    if (url.pathname === '/terms') {
      return new Response(
        `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Terms of Service — Haq (हक़)</title><style>body{font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1f2937}h1{color:#c2410c}</style></head><body><h1>Terms of Service — Haq (हक़)</h1><p>Haq provides citizen-friendly navigation and official legal/scheme references in India. Haq is an informational aid and not a substitute for professional legal counsel. In an immediate emergency, call <strong>112</strong> or <strong>181</strong> directly.</p></body></html>`,
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', ...SECURITY_HEADERS } }
      );
    }
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env);
      } catch {
        return json({
          error: 'Internal server error. In an emergency, call 112 or 181 directly.',
        }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
