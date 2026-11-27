import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import {
  computeContentHash,
  getUniversalSourceById,
  markSourceSuperseded,
  registerOrUpdateUniversalSource,
} from './registry.js';

const APPROVED_SUFFIXES = [
  '.gov.in',
  '.nic.in',
  '.ac.in',
  '.res.in',
];

const APPROVED_EXACT_HOSTS = new Set([
  'rbi.org.in',
  'www.rbi.org.in',
  'cms.rbi.org.in',
  'sancharsaathi.gov.in',
  'www.sancharsaathi.gov.in',
  'epfindia.gov.in',
  'www.epfindia.gov.in',
  'sci.gov.in',
  'www.sci.gov.in',
  'tele-law.in',
  'www.tele-law.in',
]);

const ANTI_BOT_INDICATORS = [
  /captcha/i,
  /cf-turnstile/i,
  /hcaptcha/i,
  /recaptcha/i,
  /verify you are human/i,
  /access denied/i,
];

const robotsCache = new Map();
const ingestionJobsLog = [];
let schedulerTimer = null;
let lastSuccessfulSyncAt = null;

export function isApprovedOfficialUrl(urlString) {
  try {
    const parsed = new URL(String(urlString || '').trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (APPROVED_EXACT_HOSTS.has(host)) return true;
    return APPROVED_SUFFIXES.some((suffix) => host === suffix.slice(1) || host.endsWith(suffix));
  } catch {
    return false;
  }
}

function parseRobotsDisallow(robotsText) {
  const lines = String(robotsText || '').split(/\r?\n/);
  let appliesToAll = false;
  const disallows = [];
  for (const rawLine of lines) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;
    const [rawKey, ...rest] = line.split(':');
    const key = rawKey.trim().toLowerCase();
    const val = rest.join(':').trim();
    if (key === 'user-agent') {
      appliesToAll = val === '*' || val.toLowerCase().includes('haq');
    } else if (key === 'disallow' && appliesToAll && val) {
      disallows.push(val);
    }
  }
  return disallows;
}

export async function checkRobotsTxtPermission(targetUrl, fetchImpl = globalThis.fetch) {
  if (!isApprovedOfficialUrl(targetUrl)) {
    return { allowed: false, reason: 'unapproved_domain' };
  }
  if (typeof fetchImpl !== 'function') {
    return { allowed: false, reason: 'fetch_unavailable' };
  }

  const parsed = new URL(targetUrl);
  const origin = parsed.origin;
  const cached = robotsCache.get(origin);
  let disallows = null;

  if (cached && Date.now() - cached.fetchedAt < 1000 * 60 * 60) {
    disallows = cached.disallows;
  } else {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetchImpl(`${origin}/robots.txt`, {
        signal: controller.signal,
        headers: { 'User-Agent': 'HaqPublicInfoBot/3.0 (+https://haq.local; respectful-civic-indexing)' },
      }).finally(() => clearTimeout(timer));

      if (res.status === 401 || res.status === 403 || res.status === 429) {
        return { allowed: false, reason: `robots_http_${res.status}` };
      }
      if (res.ok) {
        const txt = await res.text();
        disallows = parseRobotsDisallow(txt);
      } else {
        disallows = [];
      }
      robotsCache.set(origin, { disallows, fetchedAt: Date.now() });
    } catch {
      return { allowed: false, reason: 'robots_fetch_failed' };
    }
  }

  const reqPath = parsed.pathname || '/';
  for (const rule of disallows) {
    if (rule === '/' || reqPath.startsWith(rule)) {
      return { allowed: false, reason: `disallowed_by_robots:${rule}` };
    }
  }
  return { allowed: true, reason: 'permitted' };
}

export function clearRobotsCache() {
  robotsCache.clear();
}

function stripHtmlToText(html) {
  const noScripts = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
  const titleMatch = noScripts.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
  const body = noScripts
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
  return { title, body };
}

function chunkIntoPassages(sourceId, text, maxLen = 480) {
  const clean = String(text || '').trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.।!?])\s+/);
  const chunks = [];
  let buf = '';
  let idx = 1;
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length > maxLen && buf.length > 0) {
      chunks.push({
        passage_id: `${sourceId}#P${idx++}`,
        section: `Extracted Passage ${idx - 1}`,
        text_en: buf.trim(),
        text_hi: '',
      });
      buf = s;
    } else {
      buf = (buf + ' ' + s).trim();
    }
  }
  if (buf.trim()) {
    chunks.push({
      passage_id: `${sourceId}#P${idx}`,
      section: `Extracted Passage ${idx}`,
      text_en: buf.trim(),
      text_hi: '',
    });
  }
  return chunks.slice(0, 6);
}

function detectSupersessionFromText(sourceRecord) {
  const txt = `${sourceRecord.source_name} ${sourceRecord.content_en}`;
  const supersessionMatch = txt.match(/\b(?:supersedes|in supersession of|repeals|replaces)\s+(SRC-[A-Z0-9-]+)/i);
  if (supersessionMatch) {
    const oldId = supersessionMatch[1].toUpperCase();
    if (oldId !== sourceRecord.source_id && getUniversalSourceById(oldId)) {
      markSourceSuperseded(
        oldId,
        sourceRecord.source_id,
        `Automatically flagged as superseded by ${sourceRecord.source_id} during ingestion (${sourceRecord.last_updated_at}).`
      );
      return oldId;
    }
  }
  return null;
}

export function ingestStructuredDataset(feedConfig, payload = {}) {
  const existing = getUniversalSourceById(feedConfig.source_id);
  const contentEn = payload.content_en || existing?.content_en || `${feedConfig.source_name} official reference.`;
  const result = registerOrUpdateUniversalSource(
    {
      source_id: feedConfig.source_id,
      source_name: payload.source_name || feedConfig.source_name,
      official_url: payload.official_url || feedConfig.official_url,
      issuing_authority: payload.issuing_authority || feedConfig.issuing_authority,
      government_level: feedConfig.government_level,
      jurisdiction_code: feedConfig.jurisdiction_code,
      subjects: feedConfig.subjects,
      doc_type: feedConfig.doc_type,
      content_en: contentEn,
      content_hi_plain: payload.content_hi_plain || existing?.content_hi_plain || contentEn,
      passages: payload.passages || existing?.passages || chunkIntoPassages(feedConfig.source_id, contentEn),
    },
    { origin: payload.origin || 'ingested' }
  );
  const supersededId = detectSupersessionFromText(result.source);
  return { ...result, superseded_id: supersededId };
}

export async function ingestPermittedWebPage(feedConfig, { fetchImpl = globalThis.fetch } = {}) {
  if (!isApprovedOfficialUrl(feedConfig.official_url)) {
    return { status: 'failed_unapproved_url', error: `Unapproved official URL: ${feedConfig.official_url}` };
  }

  const robots = await checkRobotsTxtPermission(feedConfig.official_url, fetchImpl);
  if (!robots.allowed) {
    return { status: 'failed_robots', error: robots.reason };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetchImpl(feedConfig.official_url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'HaqPublicInfoBot/3.0 (+https://haq.local; respectful-civic-indexing)' },
    }).finally(() => clearTimeout(timer));

    if (res.status === 401 || res.status === 403 || res.status === 429) {
      return { status: 'failed_access_restricted', error: `HTTP ${res.status}` };
    }
    if (!res.ok) {
      return { status: 'failed_network', error: `HTTP ${res.status}` };
    }

    const html = await res.text();
    if (ANTI_BOT_INDICATORS.some((re) => re.test(html))) {
      return { status: 'failed_access_restricted', error: 'anti_bot_or_captcha_gate' };
    }

    const { title, body } = stripHtmlToText(html);
    if (!body || body.length < 30) {
      return { status: 'failed_empty_content', error: 'insufficient_extracted_text' };
    }

    const excerpt = body.slice(0, 1800);
    const result = registerOrUpdateUniversalSource(
      {
        source_id: feedConfig.source_id,
        source_name: title || feedConfig.source_name,
        official_url: feedConfig.official_url,
        issuing_authority: feedConfig.issuing_authority,
        government_level: feedConfig.government_level,
        jurisdiction_code: feedConfig.jurisdiction_code,
        subjects: feedConfig.subjects,
        doc_type: feedConfig.doc_type,
        content_en: excerpt,
        content_hi_plain: excerpt,
        passages: chunkIntoPassages(feedConfig.source_id, excerpt),
        content_hash: computeContentHash(`${title || feedConfig.source_name}|${excerpt}`),
      },
      { origin: 'ingested' }
    );
    const supersededId = detectSupersessionFromText(result.source);
    return {
      status: result.conflicts.length > 0 ? 'flagged_conflict' : result.action === 'unchanged' ? 'unchanged' : 'succeeded',
      action: result.action,
      source: result.source,
      conflicts: result.conflicts,
      superseded_id: supersededId,
    };
  } catch (err) {
    return { status: 'failed_network', error: err?.message || 'network_error' };
  }
}

export function ingestDownloadableDocument(feedConfig, { rawText, metadata = {} }) {
  if (!isApprovedOfficialUrl(feedConfig.official_url)) {
    return { status: 'failed_unapproved_url', error: 'Unapproved official URL' };
  }
  const clean = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (clean.length < 20) {
    return { status: 'failed_empty_content', error: 'Document text too short' };
  }

  const result = registerOrUpdateUniversalSource(
    {
      source_id: feedConfig.source_id,
      source_name: metadata.title || feedConfig.source_name,
      official_url: feedConfig.official_url,
      issuing_authority: metadata.issuing_authority || feedConfig.issuing_authority,
      government_level: feedConfig.government_level,
      jurisdiction_code: feedConfig.jurisdiction_code,
      subjects: feedConfig.subjects,
      doc_type: metadata.doc_type || feedConfig.doc_type,
      publication_date: metadata.publication_date || null,
      effective_date: metadata.effective_date || null,
      content_en: clean.slice(0, 2400),
      content_hi_plain: metadata.content_hi_plain || clean.slice(0, 2400),
      passages: chunkIntoPassages(feedConfig.source_id, clean.slice(0, 2400)),
    },
    { origin: 'ingested' }
  );
  const supersededId = detectSupersessionFromText(result.source);
  return {
    status: result.conflicts.length > 0 ? 'flagged_conflict' : result.action === 'unchanged' ? 'unchanged' : 'succeeded',
    action: result.action,
    source: result.source,
    conflicts: result.conflicts,
    superseded_id: supersededId,
  };
}

export function ingestManualSource(rawRecord) {
  if (!isApprovedOfficialUrl(rawRecord.official_url)) {
    throw new Error('Manual source registration requires an approved HTTPS official government or statutory URL.');
  }
  const result = registerOrUpdateUniversalSource(rawRecord, { origin: 'manual_api' });
  const supersededId = detectSupersessionFromText(result.source);
  return { ...result, superseded_id: supersededId };
}

export function loadRegisteredFeeds() {
  const feedsPath = path.join(config.repoRoot, 'legal-knowledge', 'ingestion', 'feeds.json');
  if (!fs.existsSync(feedsPath)) return [];
  const data = JSON.parse(fs.readFileSync(feedsPath, 'utf-8'));
  return data.feeds || [];
}

function recordJob(job) {
  ingestionJobsLog.unshift(job);
  if (ingestionJobsLog.length > 100) ingestionJobsLog.pop();
}

export async function runScheduledSyncCycle({
  feeds = null,
  dryRun = false,
  fetchImpl = globalThis.fetch,
} = {}) {
  const targetFeeds = feeds || loadRegisteredFeeds();
  const results = [];

  for (const feed of targetFeeds) {
    const startedAt = new Date().toISOString();
    const jobId = `JOB-${feed.feed_id}-${Date.now()}`;

    if (dryRun) {
      const existing = getUniversalSourceById(feed.source_id);
      const job = {
        job_id: jobId,
        feed_id: feed.feed_id,
        source_id: feed.source_id,
        connector: feed.connector,
        status: existing ? 'unchanged' : 'dry_run_ready',
        started_at: startedAt,
        finished_at: new Date().toISOString(),
        error_summary: null,
      };
      recordJob(job);
      results.push(job);
      continue;
    }

    let outcome;
    if (feed.connector === 'structured_dataset') {
      const res = ingestStructuredDataset(feed, { origin: 'curated_universal' });
      outcome = { status: res.action === 'unchanged' ? 'unchanged' : 'succeeded', error: null };
    } else if (feed.connector === 'permitted_web_page') {
      outcome = await ingestPermittedWebPage(feed, { fetchImpl });
    } else {
      outcome = { status: 'skipped_manual', error: null };
    }

    const job = {
      job_id: jobId,
      feed_id: feed.feed_id,
      source_id: feed.source_id,
      connector: feed.connector,
      status: outcome.status,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      error_summary: outcome.error || null,
    };
    recordJob(job);
    results.push(job);

    if (['succeeded', 'unchanged', 'flagged_conflict'].includes(outcome.status)) {
      lastSuccessfulSyncAt = job.finished_at;
    }
  }

  return {
    ran_at: new Date().toISOString(),
    total_feeds: targetFeeds.length,
    dry_run: dryRun,
    results,
  };
}

export function getIngestionStatus() {
  const failedJobs = ingestionJobsLog.filter((j) => j.status.startsWith('failed_'));
  return {
    scheduler_active: Boolean(schedulerTimer),
    registered_feeds_count: loadRegisteredFeeds().length,
    last_successful_sync: lastSuccessfulSyncAt,
    recent_jobs: ingestionJobsLog.slice(0, 20),
    failed_jobs_count: failedJobs.length,
  };
}

export function startKnowledgeScheduler(intervalMs = 1000 * 60 * 60 * 12) {
  if (schedulerTimer) return schedulerTimer;
  schedulerTimer = setInterval(() => {
    runScheduledSyncCycle({ dryRun: false }).catch(() => {});
  }, intervalMs);
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();
  return schedulerTimer;
}

export function stopKnowledgeScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
