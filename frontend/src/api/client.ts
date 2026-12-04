import type {
  ActionCentreAuthoritiesResponse,
  ActionIntent,
  AllIndiaCoverageReport,
  ChecklistItem,
  DirectoryContact,
  DomainInfo,
  DraftResponse,
  GuideApiResponse,
  GuidanceResponse,
  GuidedIntakeContext,
  HealthResponse,
  JurisdictionRegistryItem,
  LegalSourceDetail,
  MultilingualSupportReport,
  PaginatedJurisdictionsResponse,
  PreparedDraftResponse,
  ResponseMode,
  RetrievalSearchResponse,
  SchemeAssistResponse,
  UILanguage,
  VoiceCapabilitiesReport,
} from '../types';

export function getApiBaseUrl(): string {
  const env = import.meta.env as Record<string, string | boolean | undefined>;
  const configured = typeof env?.VITE_API_BASE_URL === 'string' ? env.VITE_API_BASE_URL.trim() : '';
  if (!configured) return '/api/v1';
  const trimmed = configured.replace(/\/+$/, '');
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`;
}

const API_BASE = getApiBaseUrl();
const DEFAULT_TIMEOUT_MS = 30000;
const PUBLIC_CACHE_TTL_MS = 300000;
// Strictly public, non-PII static metadata cache only (never store private citizen cases, drafts, or guidance)
const publicStaticCache = new Map<string, { expiresAt: number; data: unknown }>();

export type HaqApiErrorCode = 'timeout' | 'network' | 'server' | 'validation' | 'unauthorized' | 'unknown';

export class HaqApiError extends Error {
  readonly code: HaqApiErrorCode;
  readonly status?: number;
  readonly detail?: string;

  constructor(
    code: HaqApiErrorCode,
    message: string,
    opts?: { status?: number; detail?: string }
  ) {
    super(message);
    this.name = 'HaqApiError';
    this.code = code;
    this.status = opts?.status;
    this.detail = opts?.detail;
  }
}

export function getLocalizedApiError(
  err: unknown,
  lang: UILanguage,
  fallbackEn = 'Could not connect to Haq server. In an emergency, call 112 or 181 directly.',
  fallbackHi = 'सर्वर से संपर्क नहीं हो पाया। कृपया पुनः प्रयास करें, या आपातकाल में सीधे 112 या 181 पर कॉल करें।'
): string {
  const isHi = lang === 'hi';

  if (err instanceof HaqApiError) {
    switch (err.code) {
      case 'timeout':
        return isHi
          ? 'अनुरोध में अपेक्षा से अधिक समय लगा। कृपया पुनः प्रयास करें या इंटरनेट कनेक्शन जांचें।'
          : 'Request timed out. Please try again or check your connection.';
      case 'network':
        return isHi
          ? 'नेटवर्क त्रुटि: सर्वर से संपर्क नहीं हो पाया। कृपया इंटरनेट जांचें, या आपातकाल में 112 पर कॉल करें।'
          : 'Network error. Please check your internet connection or emergency helpline 112.';
      case 'validation':
        return isHi
          ? 'दी गई जानकारी अधूरी या अमान्य है। कृपया अपनी समस्या स्पष्ट शब्दों में लिखकर पुनः भेजें।'
          : 'Submitted details could not be validated. Please check your entry and try again.';
      case 'unauthorized':
        return isHi
          ? 'अपने सहेजे गए मामले देखने के लिए कृपया साइन इन करें।'
          : 'Please sign in to access your saved cases.';
      case 'server':
        return isHi
          ? 'हम अभी मार्गदर्शन तैयार नहीं कर पाए। कृपया थोड़ी देर बाद पुनः प्रयास करें, या आपातकाल में 112 पर कॉल करें।'
          : 'We could not generate your guidance right now. Please try again shortly, or call 112 in an emergency.';
      default:
        return isHi ? fallbackHi : fallbackEn;
    }
  }

  if (err instanceof Error) {
    const msg = (err.message || '').trim();
    if (/timed out|timeout/i.test(msg)) {
      return isHi
        ? 'अनुरोध में अपेक्षा से अधिक समय लगा। कृपया पुनः प्रयास करें या इंटरनेट कनेक्शन जांचें।'
        : 'Request timed out. Please try again or check your connection.';
    }
    if (/network|failed to fetch|load failed|networkerror/i.test(msg)) {
      return isHi
        ? 'नेटवर्क त्रुटि: सर्वर से संपर्क नहीं हो पाया। कृपया इंटरनेट जांचें, या आपातकाल में 112 पर कॉल करें।'
        : 'Network error. Please check your internet connection or emergency helpline 112.';
    }
  }

  return isHi ? fallbackHi : fallbackEn;
}

interface RawDomainInfo {
  id?: string;
  code?: string;
  label_en?: string;
  label_hi?: string;
  name_en?: string;
  name_hi?: string;
  description_en?: string;
  group?: string;
  aliases?: string[];
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit & { signal?: AbortSignal } = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await fetch(url, {
      ...options,
      credentials: options.credentials ?? 'include',
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut) {
      throw new HaqApiError('timeout', 'Request timed out. Please try again or check your connection.');
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new HaqApiError(
      'network',
      'Network error. Please check your internet connection or emergency helpline 112.'
    );
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse | null> {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/health`, { signal }, 8000);
    if (!res.ok) return null;
    return (await res.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function fetchDomainsRegistry(signal?: AbortSignal): Promise<DomainInfo[]> {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/domains`, { signal }, 10000);
    if (!res.ok) return [];
    const json = (await res.json()) as { domains?: RawDomainInfo[] };
    const rawDomains = Array.isArray(json?.domains) ? json.domains : [];
    return rawDomains
      .map((d): DomainInfo | null => {
        if (!d || typeof d !== 'object') return null;
        const rawCode = typeof d.code === 'string' ? d.code.trim() : '';
        const rawId = typeof d.id === 'string' ? d.id.trim() : '';
        const code = rawCode || rawId;
        const id = rawId || rawCode;
        if (!id || !code) return null;
        const rawNameEn = typeof d.name_en === 'string' ? d.name_en.trim() : '';
        const rawNameHi = typeof d.name_hi === 'string' ? d.name_hi.trim() : '';
        const rawLabelEn = typeof d.label_en === 'string' ? d.label_en.trim() : '';
        const rawLabelHi = typeof d.label_hi === 'string' ? d.label_hi.trim() : '';
        const nameEn = rawNameEn || rawLabelEn || id;
        const nameHi = rawNameHi || rawLabelHi || nameEn;
        const labelEn = rawLabelEn || rawNameEn || id;
        const labelHi = rawLabelHi || rawNameHi || labelEn;
        return {
          id,
          code,
          label_en: labelEn,
          label_hi: labelHi,
          name_en: nameEn,
          name_hi: nameHi,
          ...(typeof d.description_en === 'string' && d.description_en
            ? { description_en: d.description_en }
            : {}),
          ...(typeof d.group === 'string' && d.group ? { group: d.group } : {}),
          ...(Array.isArray(d.aliases) ? { aliases: d.aliases } : {}),
        };
      })
      .filter((d): d is DomainInfo => d !== null);
  } catch {
    return [];
  }
}

export async function fetchJurisdictions(
  signal?: AbortSignal
): Promise<JurisdictionRegistryItem[]> {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/knowledge/jurisdictions`, { signal }, 10000);
    if (!res.ok) return [];
    const json = (await res.json()) as { jurisdictions?: unknown[] };
    const rawList = Array.isArray(json?.jurisdictions) ? json.jurisdictions : [];
    return rawList
      .map((item): JurisdictionRegistryItem | null => {
        if (!item || typeof item !== 'object') return null;
        const r = item as Record<string, unknown>;
        if (typeof r.code !== 'string' || typeof r.name_en !== 'string') return null;
        return {
          code: r.code,
          slug: typeof r.slug === 'string' ? r.slug : r.code.toLowerCase(),
          level: typeof r.level === 'string' ? r.level : 'state',
          name_en: r.name_en,
          name_hi: typeof r.name_hi === 'string' && r.name_hi ? r.name_hi : r.name_en,
          official_portal_url:
            typeof r.official_portal_url === 'string' ? r.official_portal_url : undefined,
          state_verified: Boolean(r.state_verified),
          central_laws_applicable:
            typeof r.central_laws_applicable === 'boolean' ? r.central_laws_applicable : true,
        };
      })
      .filter((x): x is JurisdictionRegistryItem => x !== null);
  } catch {
    return [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateGuideApiResponse(raw: unknown): GuideApiResponse {
  if (!isRecord(raw) || typeof raw.status !== 'string') {
    throw new HaqApiError('validation', "We couldn't generate your guidance right now. Please try again.");
  }

  if (raw.status === 'emergency') {
    if (
      !isNonEmptyString(raw.summary) ||
      !isNonEmptyString(raw.safety_message) ||
      !Array.isArray(raw.emergency_contacts) ||
      !Array.isArray(raw.immediate_steps)
    ) {
      throw new HaqApiError('validation', "We couldn't load emergency contacts right now. Please call 112 directly.");
    }
    return raw as unknown as GuideApiResponse;
  }

  if (raw.status === 'needs_clarification') {
    if (
      !isNonEmptyString(raw.problem_summary) ||
      !isRecord(raw.clarifying_question) ||
      !isNonEmptyString(raw.clarifying_question.question) ||
      !Array.isArray(raw.clarifying_question.quick_options)
    ) {
      throw new HaqApiError('validation', "We couldn't generate your guidance right now. Please try again.");
    }
    return raw as unknown as GuideApiResponse;
  }

  if (
    raw.status === 'guidance_ready' ||
    raw.status === 'unverified_jurisdiction' ||
    raw.status === 'insufficient_sources'
  ) {
    if (
      !isNonEmptyString(raw.problem_summary) ||
      typeof raw.what_this_means !== 'string' ||
      typeof raw.what_to_do_first !== 'string' ||
      !isRecord(raw.jurisdiction) ||
      typeof raw.jurisdiction.verified !== 'boolean' ||
      !isRecord(raw.recommended_route) ||
      !isRecord(raw.draft_capability) ||
      !isRecord(raw.human_referral) ||
      !Array.isArray(raw.rights_and_options) ||
      !Array.isArray(raw.workflow_steps) ||
      !Array.isArray(raw.contacts) ||
      !Array.isArray(raw.sources) ||
      !Array.isArray(raw.limitations)
    ) {
      throw new HaqApiError('validation', "We couldn't generate your guidance right now. Please try again.");
    }

    const out = { ...raw } as Record<string, unknown>;
    if (out.query_understanding !== undefined && !isRecord(out.query_understanding)) {
      delete out.query_understanding;
    }
    if (out.orchestration_decision !== undefined && !isRecord(out.orchestration_decision)) {
      delete out.orchestration_decision;
    }
    for (const arrField of [
      'retrieved_passages',
      'evidence_references',
      'structured_evidence',
      'superseded_notices',
      'discovered_sources',
      'conflict_warnings',
      'uncertainty_notes',
      'document_checklist',
      'sanitization_warnings',
    ]) {
      if (out[arrField] !== undefined && !Array.isArray(out[arrField])) {
        delete out[arrField];
      }
    }
    for (const objField of [
      'retrieval_plan',
      'contradiction_report',
      'external_research_report',
      'situation_analysis',
      'jurisdiction_applicability',
      'evidence_reasoning',
      'decision_plan',
      'clarification_plan',
      'reliability_assessment',
    ]) {
      if (out[objField] !== undefined && !isRecord(out[objField])) {
        delete out[objField];
      }
    }
    return out as unknown as GuidanceResponse;
  }

  throw new HaqApiError('validation', "We couldn't generate your guidance right now. Please try again.");
}

async function buildHttpError(res: Response, fallbackEn: string): Promise<HaqApiError> {
  const body = (await res.json().catch(() => ({}))) as { error?: unknown; message?: unknown };
  const detail =
    typeof body.message === 'string' && body.message.trim()
      ? body.message.trim()
      : typeof body.error === 'string'
        ? body.error
        : undefined;
  const code: HaqApiErrorCode =
    res.status === 401 || res.status === 403
      ? 'unauthorized'
      : res.status === 400 || res.status === 422
        ? 'validation'
        : 'server';
  return new HaqApiError(code, detail || fallbackEn, { status: res.status, detail });
}

async function buildCitizenHeaders(opts?: { json?: boolean }): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (opts?.json) headers['Content-Type'] = 'application/json';
  return headers;
}

async function fetchWithCitizenAuth(
  url: string,
  init: RequestInit & { signal?: AbortSignal } = {},
  opts?: { citizenToken?: string; timeoutMs?: number }
): Promise<Response> {
  const authHeaders = await buildCitizenHeaders({
    json: Boolean(init.body),
  });
  const mergedHeaders = new Headers(init.headers);
  for (const [k, v] of Object.entries(authHeaders)) {
    if (!mergedHeaders.has(k)) mergedHeaders.set(k, v);
  }
  return fetchWithTimeout(
    url,
    { ...init, headers: mergedHeaders, credentials: 'same-origin' },
    opts?.timeoutMs ?? 15000
  );
}

export async function requestGuidance(
  payload: {
    message: string;
    language: UILanguage | 'hinglish';
    jurisdiction_hint?: { state?: string | null; district?: string | null };
    session_context?: Array<{ role: 'user' | 'assistant'; text: string }>;
    action_intent?: ActionIntent;
    response_mode?: ResponseMode;
    previous_plan_summary?: string;
    intake_context?: GuidedIntakeContext;
    bypass_emergency_card?: boolean;
  },
  opts?: { signal?: AbortSignal }
): Promise<GuideApiResponse> {
  const res = await fetchWithTimeout(
    `${API_BASE}/guide`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: opts?.signal,
    },
    30000
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not reach Haq server.');
  }
  const raw = await res.json();
  return validateGuideApiResponse(raw);
}

export async function requestDraft(
  payload: {
    draft_type: string;
    language: UILanguage;
    details?: Record<string, string>;
  },
  opts?: { signal?: AbortSignal }
): Promise<DraftResponse> {
  const res = await fetchWithTimeout(
    `${API_BASE}/draft`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: opts?.signal,
    },
    15000
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not generate draft.');
  }
  return (await res.json()) as DraftResponse;
}

export async function requestChecklist(
  payload: {
    domains?: string[];
    sub_issues?: string[];
    language: UILanguage;
  },
  opts?: { signal?: AbortSignal }
): Promise<ChecklistItem[]> {
  const res = await fetchWithTimeout(
    `${API_BASE}/checklist`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: opts?.signal,
    },
    15000
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not load document checklist.');
  }
  const json = (await res.json()) as { items?: ChecklistItem[] };
  return json.items || [];
}

export async function fetchDirectory(
  params?: {
    q?: string;
    category?: string;
    state?: string;
    domain?: string;
    level?: string;
    emergency?: boolean;
  },
  opts?: { signal?: AbortSignal }
): Promise<DirectoryContact[]> {
  const sp = new URLSearchParams();
  sp.set('state', params?.state || 'uttar_pradesh');
  if (params?.q) sp.set('q', params.q);
  if (params?.category) sp.set('category', params.category);
  if (params?.domain) sp.set('domain', params.domain);
  if (params?.level) sp.set('level', params.level);
  if (params?.emergency) sp.set('emergency', 'true');

  const res = await fetchWithTimeout(`${API_BASE}/directory?${sp.toString()}`, { signal: opts?.signal }, 15000);
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not load service directory.');
  }
  const json = (await res.json()) as { contacts: DirectoryContact[] };
  return json.contacts || [];
}

export async function fetchSources(
  params?: {
    q?: string;
    jurisdiction?: string;
    doc_type?: string;
    domain?: string;
    include_universal?: boolean;
    include_historical?: boolean;
  },
  opts?: { signal?: AbortSignal }
): Promise<LegalSourceDetail[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.jurisdiction) sp.set('jurisdiction', params.jurisdiction);
  if (params?.doc_type) sp.set('doc_type', params.doc_type);
  if (params?.domain) sp.set('domain', params.domain);
  if (params?.include_universal) sp.set('include_universal', 'true');
  if (params?.include_historical) sp.set('include_historical', 'true');

  const qs = sp.toString();
  const res = await fetchWithTimeout(`${API_BASE}/sources${qs ? `?${qs}` : ''}`, { signal: opts?.signal }, 15000);
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not load official sources.');
  }
  const json = (await res.json()) as { sources: LegalSourceDetail[] };
  return json.sources || [];
}

export async function searchRetrievalEvidence(
  payload: {
    query: string;
    filters?: {
      jurisdiction_codes?: string[];
      include_historical?: boolean;
      include_unverified?: boolean;
      strict_jurisdiction?: boolean;
    };
    page?: number;
    page_size?: number;
  },
  opts?: { signal?: AbortSignal }
): Promise<RetrievalSearchResponse> {
  const res = await fetchWithTimeout(
    `${API_BASE}/retrieval/search`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: opts?.signal,
    },
    15000
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not retrieve supporting document passages.');
  }
  const raw = (await res.json()) as RetrievalSearchResponse;
  if (!raw || !Array.isArray(raw.evidence)) {
    throw new HaqApiError('server', 'We could not load supporting legal passages right now. Please try again.');
  }
  return raw;
}

// Part 5A Citizen Action Centre Endpoints (/api/v1/action-centre/*)

export async function assistSchemes(
  payload: {
    query: string;
    jurisdiction_codes?: string[];
    citizen_profile?: {
      state?: string;
      citizen_category?: string;
      age?: number;
      income_category?: string;
    };
    language?: UILanguage | 'hinglish';
    limit?: number;
  },
  opts?: { signal?: AbortSignal }
): Promise<SchemeAssistResponse> {
  const res = await fetchWithTimeout(
    `${API_BASE}/action-centre/schemes/assist`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: opts?.signal,
    },
    15000
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not evaluate relevant government schemes.');
  }
  return (await res.json()) as SchemeAssistResponse;
}

export async function fetchActionCentreAuthorities(
  params?: {
    q?: string;
    state?: string;
    category?: string;
    domain?: string;
    level?: string;
    language?: UILanguage;
  },
  opts?: { signal?: AbortSignal }
): Promise<ActionCentreAuthoritiesResponse> {
  const sp = new URLSearchParams();
  sp.set('state', params?.state || 'uttar_pradesh');
  if (params?.q) sp.set('q', params.q);
  if (params?.category) sp.set('category', params.category);
  if (params?.domain) sp.set('domain', params.domain);
  if (params?.level) sp.set('level', params.level);
  if (params?.language) sp.set('language', params.language);

  const res = await fetchWithTimeout(
    `${API_BASE}/action-centre/authorities?${sp.toString()}`,
    { signal: opts?.signal },
    15000
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not load authority directory metadata.');
  }
  return (await res.json()) as ActionCentreAuthoritiesResponse;
}

export async function prepareActionCentreDraft(
  payload: {
    draft_type: string;
    language: UILanguage;
    details?: Record<string, string>;
    case_id?: string | null;
  },
  opts?: { signal?: AbortSignal; citizenToken?: string }
): Promise<PreparedDraftResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const res = await fetchWithTimeout(
    `${API_BASE}/action-centre/drafts/prepare`,
    {
      method: 'POST',
      headers,
      credentials: 'same-origin',
      body: JSON.stringify(payload),
      signal: opts?.signal,
    },
    15000
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not prepare citizen draft.');
  }
  return (await res.json()) as PreparedDraftResponse;
}

export async function syncCreateServerCase(
  payload: {
    title: string;
    problem_summary: string;
    client_case_id?: string;
    jurisdiction?: {
      level: string;
      state: string | null;
      district: string | null;
      jurisdiction_code: string;
    };
    user_notes?: string[];
  },
  citizenToken?: string
): Promise<string | null> {
  try {
    const res = await fetchWithCitizenAuth(
      `${API_BASE}/action-centre/cases`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { citizenToken, timeoutMs: 8000 }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { case?: { case_id?: string } };
    return json?.case?.case_id ?? null;
  } catch {
    return null;
  }
}

export async function syncGuestCasesToServer(
  guestCases: Array<{
    id: string;
    server_case_id?: string;
    title: string;
    summary: string;
    jurisdiction_state?: string | null;
    jurisdiction_district?: string | null;
    checklist?: Array<{
      id: string;
      label: string;
      why_needed?: string;
      requirement_level?: string;
      status?: string;
      obtained_from?: string;
    }>;
    user_notes?: string[];
  }>
): Promise<{
  synced_count: number;
  skipped_count: number;
  results: Array<{ client_case_id?: string; case_id?: string; status?: string }>;
  cases: Array<Record<string, unknown>>;
}> {
  const payload = guestCases.slice(0, 25).map((c) => ({
    client_case_id: c.id,
    server_case_id: c.server_case_id || undefined,
    title: c.title?.trim() || 'Citizen Guidance Case',
    problem_summary: c.summary?.trim() || c.title?.trim() || 'Citizen Guidance Case',
    jurisdiction: {
      level: c.jurisdiction_state && c.jurisdiction_state !== 'central' ? 'state' : 'central',
      state: c.jurisdiction_state || null,
      district: c.jurisdiction_district || null,
      jurisdiction_code: c.jurisdiction_state || 'IN-CENTRAL',
    },
    document_checklist: (c.checklist || []).map((item) => ({
      doc_id: item.id,
      label: item.label,
      description: item.why_needed || '',
      requirement_type: item.requirement_level === 'source_specified' ? 'required' : 'optional',
      status: item.status === 'available' ? 'have' : item.status === 'not_applicable' ? 'have' : 'missing',
      user_note: item.obtained_from || '',
    })),
    user_notes: Array.isArray(c.user_notes) ? c.user_notes : [],
  }));

  const res = await fetchWithCitizenAuth(
    `${API_BASE}/action-centre/cases/sync`,
    {
      method: 'POST',
      body: JSON.stringify({ cases: payload }),
    },
    { timeoutMs: 12000 }
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'We could not save your local cases right now. Your cases are safe on this device.');
  }
  return (await res.json()) as {
    synced_count: number;
    skipped_count: number;
    results: Array<{ client_case_id?: string; case_id?: string; status?: string }>;
    cases: Array<Record<string, unknown>>;
  };
}

export async function syncUpdateServerCase(
  serverCaseId: string,
  patch: Record<string, unknown>,
  citizenToken?: string
): Promise<void> {
  try {
    await fetchWithCitizenAuth(
      `${API_BASE}/action-centre/cases/${encodeURIComponent(serverCaseId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      },
      { citizenToken, timeoutMs: 8000 }
    );
  } catch {
    // Best-effort mirror; local storage remains primary
  }
}

export async function syncDeleteServerCase(
  serverCaseId: string,
  citizenToken?: string
): Promise<void> {
  try {
    await fetchWithCitizenAuth(
      `${API_BASE}/action-centre/cases/${encodeURIComponent(serverCaseId)}`,
      { method: 'DELETE' },
      { citizenToken, timeoutMs: 8000 }
    );
  } catch {
    // Best-effort mirror
  }
}

export async function syncCreateServerReminder(
  serverCaseId: string,
  payload: {
    title: string;
    due_date: string;
    reminder_type?: string;
    source_id?: string | null;
    notes?: string;
  },
  citizenToken?: string
): Promise<string | null> {
  try {
    const res = await fetchWithCitizenAuth(
      `${API_BASE}/action-centre/cases/${encodeURIComponent(serverCaseId)}/reminders`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { citizenToken, timeoutMs: 8000 }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { reminder?: { reminder_id?: string } };
    return json?.reminder?.reminder_id ?? null;
  } catch {
    return null;
  }
}

export async function fetchServerCases(
  citizenToken?: string,
  opts?: { signal?: AbortSignal }
): Promise<Array<Record<string, unknown>>> {
  const res = await fetchWithCitizenAuth(
    `${API_BASE}/action-centre/cases`,
    { signal: opts?.signal },
    { citizenToken, timeoutMs: 10000 }
  );
  if (!res.ok) {
    throw await buildHttpError(res, 'Please sign in to access your saved cases.');
  }
  const json = (await res.json()) as { cases?: Array<Record<string, unknown>> };
  return Array.isArray(json?.cases) ? json.cases : [];
}

// Part 6A All-India Expansion, Multilingual, Voice & Public-Safe Low-Bandwidth Endpoints (/api/v1/expansion/*)

async function fetchPublicCachedJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const now = Date.now();
  const cached = publicStaticCache.get(url);
  if (cached && cached.expiresAt > now) {
    return cached.data as T;
  }
  const res = await fetchWithTimeout(url, { signal }, 15000);
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not load public Haq metadata.');
  }
  const data = (await res.json()) as T;
  publicStaticCache.set(url, { expiresAt: now + PUBLIC_CACHE_TTL_MS, data });
  return data;
}

export async function fetchExpansionCoverage(
  opts?: { signal?: AbortSignal }
): Promise<AllIndiaCoverageReport> {
  return fetchPublicCachedJson<AllIndiaCoverageReport>(`${API_BASE}/expansion/coverage`, opts?.signal);
}

export async function fetchExpansionJurisdictions(
  params?: { page?: number; page_size?: number; compact?: boolean },
  opts?: { signal?: AbortSignal }
): Promise<PaginatedJurisdictionsResponse> {
  const sp = new URLSearchParams();
  sp.set('page', String(params?.page ?? 1));
  sp.set('page_size', String(params?.page_size ?? 12));
  sp.set('compact', params?.compact === false ? 'false' : 'true');
  return fetchPublicCachedJson<PaginatedJurisdictionsResponse>(
    `${API_BASE}/expansion/jurisdictions?${sp.toString()}`,
    opts?.signal
  );
}

export async function fetchExpansionLanguages(
  opts?: { signal?: AbortSignal }
): Promise<MultilingualSupportReport> {
  return fetchPublicCachedJson<MultilingualSupportReport>(`${API_BASE}/expansion/languages`, opts?.signal);
}

export async function fetchVoiceCapabilities(
  opts?: { signal?: AbortSignal }
): Promise<VoiceCapabilitiesReport> {
  return fetchPublicCachedJson<VoiceCapabilitiesReport>(`${API_BASE}/expansion/voice/capabilities`, opts?.signal);
}

export interface CloudflareAuthStatus {
  authenticated: boolean;
  googleConfigured: boolean;
  user: {
    sub: string;
    email: string | null;
    name: string | null;
    picture: string | null;
  } | null;
}

export function getGoogleAuthStartUrl(opts?: {
  returnTo?: string;
  mode?: 'popup' | 'redirect';
}): string {
  const sp = new URLSearchParams();
  if (opts?.returnTo) sp.set('return_to', opts.returnTo);
  if (opts?.mode) sp.set('mode', opts.mode);
  const qs = sp.toString();
  return `${API_BASE}/auth/google/start${qs ? `?${qs}` : ''}`;
}

export async function fetchCloudflareAuthMe(signal?: AbortSignal): Promise<CloudflareAuthStatus | null> {
  try {
    const res = await fetchWithTimeout(`${API_BASE}/auth/me`, { signal, credentials: 'same-origin' }, 8000);
    if (!res.ok) return null;
    return (await res.json()) as CloudflareAuthStatus;
  } catch {
    return null;
  }
}

export async function logoutCloudflareAuth(): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE}/auth/logout`,
      { method: 'POST', credentials: 'same-origin' },
      8000
    );
    return res.ok;
  } catch {
    return false;
  }
}
