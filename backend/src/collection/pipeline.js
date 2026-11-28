import crypto from 'node:crypto';
import { config } from '../config.js';
import { computeContentHash } from '../knowledge/registry.js';
import { checkRobotsTxtPermission } from '../knowledge/ingestion.js';
import { extractContent } from './extractors.js';
import { runDocumentQualityChecks } from './quality.js';
import { safeFetchResource, validateSafeSourceUrl } from './security.js';
import { classifyJurisdictionFromSource } from './sourceRegistry.js';
import { CollectionStorage } from './storage.js';

const FREQUENCY_MS = {
  hourly: 60 * 60 * 1000,
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
  manual: Number.POSITIVE_INFINITY,
};

function makeDocumentId(sourceId, url) {
  const hash = crypto.createHash('sha1').update(`${sourceId}|${url}`).digest('hex').slice(0, 10).toUpperCase();
  return `DOC-${sourceId}-${hash}`;
}

export async function ingestFromSource({
  sourceId,
  storage,
  fetchImpl = globalThis.fetch,
  ocrAdapter = null,
  allowLocalhostForTests = false,
  requireOfficialDomain = true,
  maxBytes = config.collectionMaxBytes,
  timeoutMs = config.collectionFetchTimeoutMs,
  skipRobotsForLocalTests = false,
  triggerType = 'manual',
} = {}) {
  const startedAt = new Date().toISOString();
  const jobId = `COLJOB-${sourceId}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;

  const source = storage.getSource(sourceId);
  if (!source) {
    const job = await storage.recordJob({
      job_id: jobId,
      source_id: sourceId,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      retrieved_count: 0,
      succeeded_count: 0,
      failed_count: 1,
      duplicate_count: 0,
      error_info: `Source "${sourceId}" is not registered`,
      status: 'failed',
      trigger_type: triggerType,
    });
    return { ok: false, job, error: job.error_info };
  }

  // Step 1-2: URL / SSRF Validation & Robots check
  const urlCheck = await validateSafeSourceUrl(source.official_url, {
    allowLocalhostForTests,
    requireOfficialDomain,
  });
  if (!urlCheck.valid) {
    const updatedSource = { ...source, last_checked_at: startedAt, last_known_failure: urlCheck.reason };
    await storage.upsertSource(updatedSource);
    const job = await storage.recordJob({
      job_id: jobId,
      source_id: sourceId,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      retrieved_count: 0,
      succeeded_count: 0,
      failed_count: 1,
      duplicate_count: 0,
      error_info: urlCheck.reason,
      status: 'failed',
      trigger_type: triggerType,
    });
    return { ok: false, job, error: urlCheck.reason };
  }

  if (!skipRobotsForLocalTests && !allowLocalhostForTests) {
    const robots = await checkRobotsTxtPermission(source.official_url, fetchImpl);
    if (!robots.allowed) {
      const updatedSource = { ...source, last_checked_at: startedAt, last_known_failure: robots.reason };
      await storage.upsertSource(updatedSource);
      const job = await storage.recordJob({
        job_id: jobId,
        source_id: sourceId,
        started_at: startedAt,
        finished_at: new Date().toISOString(),
        retrieved_count: 0,
        succeeded_count: 0,
        failed_count: 1,
        duplicate_count: 0,
        error_info: robots.reason,
        status: 'failed',
        trigger_type: triggerType,
      });
      return { ok: false, job, error: robots.reason };
    }
  }

  // Step 3-5: Download & File validation
  const fetched = await safeFetchResource(source.official_url, {
    maxBytes,
    timeoutMs,
    fetchImpl,
    allowLocalhostForTests,
    requireOfficialDomain,
  });

  if (!fetched.ok) {
    const isUnavailable = fetched.statusCode === 404 || fetched.statusCode === 410;
    const updatedSource = {
      ...source,
      last_checked_at: startedAt,
      last_known_failure: fetched.reason,
      active: isUnavailable ? false : source.active,
    };
    await storage.upsertSource(updatedSource);

    const job = await storage.recordJob({
      job_id: jobId,
      source_id: sourceId,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      retrieved_count: 0,
      succeeded_count: 0,
      failed_count: 1,
      duplicate_count: 0,
      error_info: fetched.reason,
      status: 'failed',
      status_code: fetched.statusCode || 0,
      trigger_type: triggerType,
      transient_error: fetched.statusCode >= 500 || String(fetched.reason).startsWith('network_error:') || fetched.reason === 'fetch_timeout',
    });
    return { ok: false, job, error: fetched.reason, source_unavailable: isUnavailable };
  }

  // Step 6-7: Text & Metadata Extraction
  const extracted = await extractContent({
    format: source.format_hint || null,
    buffer: fetched.buffer,
    contentType: fetched.contentType,
    url: fetched.finalUrl,
    ocrAdapter,
  });

  storage.recordExtractionResult({
    job_id: jobId,
    source_id: sourceId,
    format: extracted.format,
    ok: extracted.ok,
    extraction_status: extracted.extraction_status,
    error: extracted.error || null,
    at: new Date().toISOString(),
  });

  if (!extracted.ok) {
    await storage.upsertSource({
      ...source,
      last_checked_at: startedAt,
      last_known_failure: extracted.error || extracted.extraction_status,
    });
    const job = await storage.recordJob({
      job_id: jobId,
      source_id: sourceId,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      retrieved_count: 1,
      succeeded_count: 0,
      failed_count: 1,
      duplicate_count: 0,
      error_info: `${extracted.extraction_status}: ${extracted.error || 'extraction failed'}`,
      status: 'failed',
      trigger_type: triggerType,
    });
    return { ok: false, job, error: job.error_info, extraction: extracted };
  }

  // Step 8-10: Metadata assembly, Duplicate / Version / Quality checks
  const nowIso = new Date().toISOString();
  const jurisdictionMeta = classifyJurisdictionFromSource(source);
  const contentHash = computeContentHash(extracted.text);
  const docId = makeDocumentId(source.source_id, fetched.finalUrl);

  const docCandidate = {
    document_id: docId,
    source_id: source.source_id,
    original_url: fetched.finalUrl,
    document_title: extracted.metadata?.title || source.source_name,
    issuing_authority: source.issuing_authority,
    document_type: extracted.metadata?.doc_type || (source.source_type === 'gazette' ? 'notification' : 'portal_guide'),
    publication_date: extracted.metadata?.publication_date || null,
    effective_date: extracted.metadata?.effective_date || null,
    expiry_date: null,
    retrieved_at: nowIso,
    last_modified_at: fetched.lastModified ? new Date(fetched.lastModified).toISOString() : null,
    document_version: 1,
    content_hash: contentHash,
    language: extracted.metadata?.language || 'en',
    jurisdiction_code: jurisdictionMeta.jurisdiction_code,
    subject_tags: [source.subject].filter(Boolean),
    extraction_status: extracted.extraction_status,
    supersession_status: 'current',
    verification_status: 'awaiting_review',
    lifecycle_status: 'processed',
    reliability_class: source.reliability_class,
    document_stage: source.document_stage,
    content_text: extracted.text,
  };

  const quality = runDocumentQualityChecks(docCandidate, {
    existingDocs: storage.listDocuments({ sourceId: source.source_id }),
  });
  docCandidate.quality_report = quality;

  if (!quality.passed) {
    await storage.upsertSource({
      ...source,
      last_checked_at: nowIso,
      last_known_failure: `quality_failed:${quality.issues.join(',')}`,
    });
    const job = await storage.recordJob({
      job_id: jobId,
      source_id: sourceId,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      retrieved_count: 1,
      succeeded_count: 0,
      failed_count: 1,
      duplicate_count: 0,
      error_info: `quality_failed:${quality.issues.join(',')}`,
      status: 'failed',
      trigger_type: triggerType,
    });
    return { ok: false, job, quality, error: job.error_info };
  }

  // Step 11-12: Versioned Storage + Index-ready output
  docCandidate.lifecycle_status = 'indexed_ready';
  const saveResult = await storage.saveVersionedDocument(docCandidate, source);

  await storage.upsertSource({
    ...source,
    last_checked_at: nowIso,
    last_successful_sync_at: nowIso,
    last_known_failure: null,
    active: true,
  });

  const job = await storage.recordJob({
    job_id: jobId,
    source_id: sourceId,
    started_at: startedAt,
    finished_at: new Date().toISOString(),
    retrieved_count: 1,
    succeeded_count: saveResult.action === 'duplicate_skipped' ? 0 : 1,
    failed_count: 0,
    duplicate_count: saveResult.action === 'duplicate_skipped' ? 1 : 0,
    error_info: null,
    status: saveResult.action === 'duplicate_skipped' ? 'completed_no_change' : 'completed',
    trigger_type: triggerType,
  });

  return {
    ok: true,
    job,
    action: saveResult.action,
    document: saveResult.document,
    previous_version: saveResult.previous_version || null,
    diff: saveResult.diff || null,
    quality,
  };
}

export class SourceMonitor {
  constructor({ storage = new CollectionStorage(), maxRetries = 2, baseBackoffMs = 200 } = {}) {
    this.storage = storage;
    this.maxRetries = maxRetries;
    this.baseBackoffMs = baseBackoffMs;
    this.timer = null;
  }

  isSourceDue(source, nowMs = Date.now()) {
    if (!source || !source.active) return false;
    const interval = FREQUENCY_MS[source.update_frequency] ?? FREQUENCY_MS.weekly;
    if (!Number.isFinite(interval)) return false;
    if (!source.last_checked_at) return true;
    const lastMs = Date.parse(source.last_checked_at);
    if (!Number.isFinite(lastMs)) return true;
    return nowMs - lastMs >= interval;
  }

  async ingestWithRetry(sourceId, opts = {}) {
    let lastOutcome = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (attempt > 0 && this.baseBackoffMs > 0) {
        const delay = this.baseBackoffMs * Math.pow(2, attempt - 1);
        await new Promise((r) => setTimeout(r, delay));
      }
      lastOutcome = await ingestFromSource({
        sourceId,
        storage: this.storage,
        ...opts,
        triggerType: attempt === 0 ? opts.triggerType || 'scheduled' : `retry_${attempt}`,
      });
      if (lastOutcome.ok || !lastOutcome.job?.transient_error) {
        return lastOutcome;
      }
    }
    return lastOutcome;
  }

  async runScheduledMonitoring({ nowMs = Date.now(), ...opts } = {}) {
    const activeSources = this.storage.listSources({ activeOnly: true });
    const dueSources = activeSources.filter((s) => this.isSourceDue(s, nowMs));
    const results = [];

    for (const s of dueSources) {
      const outcome = await this.ingestWithRetry(s.source_id, { ...opts, triggerType: 'scheduled' });
      results.push({ source_id: s.source_id, ok: outcome.ok, action: outcome.action || null, error: outcome.error || null });
    }

    return {
      ran_at: new Date(nowMs).toISOString(),
      checked_count: dueSources.length,
      succeeded_count: results.filter((r) => r.ok).length,
      failed_count: results.filter((r) => !r.ok).length,
      results,
    };
  }

  async retryFailedJob(jobId, opts = {}) {
    const failedJob = this.storage.ingestionJobs.find((j) => j.job_id === jobId);
    if (!failedJob) {
      throw new Error(`Ingestion job "${jobId}" not found`);
    }
    return this.ingestWithRetry(failedJob.source_id, { ...opts, triggerType: `manual_retry:${jobId}` });
  }

  async reprocessSource(sourceId, opts = {}) {
    return this.ingestWithRetry(sourceId, { ...opts, triggerType: 'manual_reprocess' });
  }

  getJobHistory() {
    return [...this.storage.ingestionJobs];
  }

  start(intervalMs = 60 * 60 * 1000, opts = {}) {
    if (this.timer) return this.timer;
    this.timer = setInterval(() => {
      this.runScheduledMonitoring(opts).catch(() => {});
    }, intervalMs);
    if (typeof this.timer.unref === 'function') this.timer.unref();
    return this.timer;
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
