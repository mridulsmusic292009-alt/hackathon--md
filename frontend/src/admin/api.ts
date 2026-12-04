import { getApiBaseUrl } from '../api/client';
import type {
  CollectionDocument,
  CollectionSource,
  CollectionSourcePayload,
  CoverageMetadata,
  DocumentVersion,
  IngestOutcome,
  IngestionJob,
  MonitorRunSummary,
} from './types';

const API_V1_BASE = getApiBaseUrl();
const ADMIN_API_BASE = `${API_V1_BASE}/admin/collection`;
const DEFAULT_TIMEOUT_MS = 20000;
const SESSION_TOKEN_KEY = 'haq:admin:token:v1';

export type AdminApiErrorCode =
  | 'unauthorized'
  | 'disabled'
  | 'validation'
  | 'rate_limited'
  | 'not_found'
  | 'timeout'
  | 'network'
  | 'server';

export class AdminApiError extends Error {
  readonly code: AdminApiErrorCode;
  readonly status?: number;
  readonly details?: string[];

  constructor(
    code: AdminApiErrorCode,
    message: string,
    opts?: { status?: number; details?: string[] }
  ) {
    super(message);
    this.name = 'AdminApiError';
    this.code = code;
    this.status = opts?.status;
    this.details = opts?.details;
  }
}

export function loadStoredAdminToken(): string {
  try {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveStoredAdminToken(token: string): void {
  try {
    if (token) {
      window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // Fallback to in-memory state if sessionStorage is restricted
  }
}

export function clearStoredAdminToken(): void {
  saveStoredAdminToken('');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

async function adminFetchJson<T>(
  path: string,
  token: string,
  init: RequestInit & { signal?: AbortSignal } = {},
  validator?: (raw: unknown) => T
): Promise<T> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    throw new AdminApiError(
      'unauthorized',
      'Administrator access token is required.'
    );
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, DEFAULT_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (init.signal) {
    if (init.signal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      init.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${cleanToken}`);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${ADMIN_API_BASE}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });

    const body = await res.json().catch(() => ({}));
    const bodyObj = isRecord(body) ? body : {};
    const serverMsg =
      typeof bodyObj.error === 'string' && bodyObj.error.trim()
        ? bodyObj.error.trim()
        : undefined;
    const serverDetails = Array.isArray(bodyObj.details)
      ? bodyObj.details.filter((d): d is string => typeof d === 'string')
      : undefined;

    if (!res.ok) {
      // Allow 422 from ingest/retry when structured job outcome is present
      if (
        res.status === 422 &&
        isRecord(body) &&
        typeof body.ok === 'boolean' &&
        isRecord(body.job)
      ) {
        return (validator ? validator(body) : body) as T;
      }

      if (res.status === 401 || res.status === 403) {
        throw new AdminApiError(
          'unauthorized',
          serverMsg || 'Unauthorized: invalid or expired administrator credentials.',
          { status: res.status }
        );
      }
      if (res.status === 503) {
        throw new AdminApiError(
          'disabled',
          serverMsg || 'Administrative collection endpoints are disabled on this server.',
          { status: res.status }
        );
      }
      if (res.status === 429) {
        throw new AdminApiError(
          'rate_limited',
          'Too many requests in one minute. Please wait briefly and try again.',
          { status: res.status }
        );
      }
      if (res.status === 404) {
        throw new AdminApiError('not_found', serverMsg || 'Requested resource not found.', {
          status: res.status,
        });
      }
      if (res.status === 400 || res.status === 422) {
        throw new AdminApiError(
          'validation',
          serverMsg || 'Request rejected by backend validation.',
          { status: res.status, details: serverDetails }
        );
      }
      throw new AdminApiError(
        'server',
        serverMsg || `Backend error (${res.status}).`,
        { status: res.status }
      );
    }

    return (validator ? validator(body) : body) as T;
  } catch (err) {
    if (err instanceof AdminApiError) throw err;
    if (timedOut) {
      throw new AdminApiError('timeout', 'Admin API request timed out. Please retry.');
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new AdminApiError('network', 'Network error while reaching administrative endpoints.');
  } finally {
    clearTimeout(timer);
    if (init.signal) {
      init.signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export function validateCoverageResponse(raw: unknown): CoverageMetadata {
  if (
    !isRecord(raw) ||
    typeof raw.total_sources !== 'number' ||
    typeof raw.total_documents !== 'number' ||
    typeof raw.total_jobs !== 'number' ||
    !isRecord(raw.by_jurisdiction)
  ) {
    throw new AdminApiError('server', 'Invalid coverage metadata shape from backend.');
  }
  return raw as unknown as CoverageMetadata;
}

export function validateSourcesResponse(raw: unknown): CollectionSource[] {
  if (!isRecord(raw) || !Array.isArray(raw.sources)) {
    throw new AdminApiError('server', 'Invalid sources list shape from backend.');
  }
  return raw.sources.filter(
    (s): s is CollectionSource =>
      isRecord(s) && typeof s.source_id === 'string' && typeof s.source_name === 'string'
  );
}

export function validateDocumentsResponse(raw: unknown): CollectionDocument[] {
  if (!isRecord(raw) || !Array.isArray(raw.documents)) {
    throw new AdminApiError('server', 'Invalid documents list shape from backend.');
  }
  return raw.documents.filter(
    (d): d is CollectionDocument =>
      isRecord(d) && typeof d.document_id === 'string' && typeof d.document_title === 'string'
  );
}

export function validateVersionsResponse(raw: unknown): DocumentVersion[] {
  if (!isRecord(raw) || !Array.isArray(raw.versions)) {
    throw new AdminApiError('server', 'Invalid document version history shape from backend.');
  }
  return raw.versions as unknown as DocumentVersion[];
}

export function validateJobsResponse(raw: unknown): IngestionJob[] {
  if (!isRecord(raw) || !Array.isArray(raw.jobs)) {
    throw new AdminApiError('server', 'Invalid ingestion jobs shape from backend.');
  }
  return raw.jobs.filter(
    (j): j is IngestionJob => isRecord(j) && typeof j.job_id === 'string'
  );
}

export async function verifyAdminToken(
  token: string,
  signal?: AbortSignal
): Promise<CoverageMetadata> {
  return fetchAdminCoverage(token, signal);
}

export async function fetchAdminCoverage(
  token: string,
  signal?: AbortSignal
): Promise<CoverageMetadata> {
  return adminFetchJson('/coverage', token, { signal }, validateCoverageResponse);
}

export async function fetchAdminSources(
  token: string,
  params?: { jurisdiction_code?: string; active_only?: boolean },
  signal?: AbortSignal
): Promise<CollectionSource[]> {
  const sp = new URLSearchParams();
  if (params?.jurisdiction_code) sp.set('jurisdiction_code', params.jurisdiction_code);
  if (params?.active_only) sp.set('active_only', 'true');
  const qs = sp.toString();
  return adminFetchJson(`/sources${qs ? `?${qs}` : ''}`, token, { signal }, validateSourcesResponse);
}

export async function upsertAdminSource(
  token: string,
  payload: CollectionSourcePayload,
  signal?: AbortSignal
): Promise<CollectionSource> {
  const res = await adminFetchJson<{ source?: CollectionSource }>(
    '/sources',
    token,
    {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    },
    (raw) => {
      if (!isRecord(raw) || !isRecord(raw.source)) {
        throw new AdminApiError('server', 'Invalid saved source payload from backend.');
      }
      return raw as { source: CollectionSource };
    }
  );
  return res.source!;
}

export async function fetchAdminDocuments(
  token: string,
  params?: { source_id?: string; jurisdiction_code?: string },
  signal?: AbortSignal
): Promise<CollectionDocument[]> {
  const sp = new URLSearchParams();
  if (params?.source_id) sp.set('source_id', params.source_id);
  if (params?.jurisdiction_code) sp.set('jurisdiction_code', params.jurisdiction_code);
  const qs = sp.toString();
  return adminFetchJson(
    `/documents${qs ? `?${qs}` : ''}`,
    token,
    { signal },
    validateDocumentsResponse
  );
}

export async function fetchAdminDocumentVersions(
  token: string,
  documentId: string,
  signal?: AbortSignal
): Promise<DocumentVersion[]> {
  return adminFetchJson(
    `/documents/${encodeURIComponent(documentId)}/versions`,
    token,
    { signal },
    validateVersionsResponse
  );
}

export async function triggerAdminIngest(
  token: string,
  sourceId: string,
  signal?: AbortSignal
): Promise<IngestOutcome> {
  return adminFetchJson(
    `/ingest/${encodeURIComponent(sourceId)}`,
    token,
    { method: 'POST', signal },
    (raw) => {
      if (!isRecord(raw) || typeof raw.ok !== 'boolean' || !isRecord(raw.job)) {
        throw new AdminApiError('server', 'Invalid ingestion outcome response.');
      }
      return raw as unknown as IngestOutcome;
    }
  );
}

export async function runAdminMonitor(
  token: string,
  signal?: AbortSignal
): Promise<MonitorRunSummary> {
  return adminFetchJson(
    '/monitor/run',
    token,
    { method: 'POST', signal },
    (raw) => {
      if (!isRecord(raw) || typeof raw.checked_count !== 'number' || !Array.isArray(raw.results)) {
        throw new AdminApiError('server', 'Invalid monitor summary response.');
      }
      return raw as unknown as MonitorRunSummary;
    }
  );
}

export async function fetchAdminJobs(
  token: string,
  signal?: AbortSignal
): Promise<IngestionJob[]> {
  return adminFetchJson('/jobs', token, { signal }, validateJobsResponse);
}

export async function retryAdminJob(
  token: string,
  jobId: string,
  signal?: AbortSignal
): Promise<IngestOutcome> {
  return adminFetchJson(
    `/jobs/${encodeURIComponent(jobId)}/retry`,
    token,
    { method: 'POST', signal },
    (raw) => {
      if (!isRecord(raw) || typeof raw.ok !== 'boolean' || !isRecord(raw.job)) {
        throw new AdminApiError('server', 'Invalid job retry outcome response.');
      }
      return raw as unknown as IngestOutcome;
    }
  );
}
