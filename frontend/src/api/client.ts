import type {
  ActionIntent,
  ChecklistItem,
  DirectoryContact,
  DomainInfo,
  DraftResponse,
  GuideApiResponse,
  GuidedIntakeContext,
  HealthResponse,
  LegalSourceDetail,
  ResponseMode,
  UILanguage,
} from '../types';

const API_BASE = '/api/v1';
const DEFAULT_TIMEOUT_MS = 30000;

export type HaqApiErrorCode = 'timeout' | 'network' | 'server' | 'validation' | 'unknown';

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
      case 'server':
        return isHi
          ? 'सर्वर में अस्थायी समस्या आई। कृपया थोड़ी देर बाद पुनः प्रयास करें, या आपातकाल में 112 पर कॉल करें।'
          : 'The Haq server encountered a temporary issue. Please try again shortly, or call 112 in an emergency.';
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

async function buildHttpError(res: Response, fallbackEn: string): Promise<HaqApiError> {
  const body = (await res.json().catch(() => ({}))) as { error?: unknown };
  const detail = typeof body.error === 'string' ? body.error : undefined;
  const code: HaqApiErrorCode =
    res.status === 400 || res.status === 422 ? 'validation' : 'server';
  return new HaqApiError(code, detail || fallbackEn, { status: res.status, detail });
}

export async function requestGuidance(
  payload: {
    message: string;
    language: UILanguage;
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
  return (await res.json()) as GuideApiResponse;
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
  },
  opts?: { signal?: AbortSignal }
): Promise<LegalSourceDetail[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.jurisdiction) sp.set('jurisdiction', params.jurisdiction);
  if (params?.doc_type) sp.set('doc_type', params.doc_type);
  if (params?.domain) sp.set('domain', params.domain);

  const qs = sp.toString();
  const res = await fetchWithTimeout(`${API_BASE}/sources${qs ? `?${qs}` : ''}`, { signal: opts?.signal }, 15000);
  if (!res.ok) {
    throw await buildHttpError(res, 'Could not load official sources.');
  }
  const json = (await res.json()) as { sources: LegalSourceDetail[] };
  return json.sources || [];
}
