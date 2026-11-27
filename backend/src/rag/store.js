import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { config } from '../config.js';
import {
  getUniversalRegistryEntries,
  getUniversalSourceById,
  toLegacyCompatibleSource,
} from '../knowledge/registry.js';

const REQUIRED_SOURCE_FIELDS = [
  'id',
  'title',
  'doc_type',
  'section_ref',
  'issuing_authority',
  'jurisdiction_code',
  'domain_tag',
  'effective_date',
  'amendment_status',
  'official_url',
  'last_verified_at',
  'review_status',
  'content_en',
  'content_hi_plain',
];

function readJsonFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw);
}

function validateSourceRecord(record) {
  for (const field of REQUIRED_SOURCE_FIELDS) {
    if (!record[field]) {
      throw new Error(`Invalid legal source record (${record.id || 'unknown'}): missing "${field}"`);
    }
  }
  return record;
}

const sourcesDir = path.join(config.repoRoot, 'legal-knowledge', 'sources');
const registryDir = path.join(config.repoRoot, 'legal-knowledge', 'registry');
const directoryFile = path.join(config.repoRoot, 'legal-knowledge', 'directory', 'contacts.json');

// Auto-discover all source JSON files so adding new states or domains requires zero code edits
const sourceFiles = fs
  .readdirSync(sourcesDir)
  .filter((name) => name.endsWith('.json'))
  .sort();

const allLocalSources = sourceFiles
  .flatMap((fileName) => readJsonFile(path.join(sourcesDir, fileName)))
  .map(validateSourceRecord);

const sourceByIdMap = new Map(allLocalSources.map((s) => [s.id, s]));
const localDirectory = readJsonFile(directoryFile);
const domainsRegistry = readJsonFile(path.join(registryDir, 'domains.json'));
const statesRegistry = readJsonFile(path.join(registryDir, 'states.json'));

let pgPool = null;
let pgAvailable = false;

if (config.databaseUrl) {
  pgPool = new pg.Pool({
    connectionString: config.databaseUrl,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 3000,
  });
  pgPool.on('error', () => {
    pgAvailable = false;
  });
  pgPool
    .query('SELECT 1')
    .then(() => {
      pgAvailable = true;
    })
    .catch(() => {
      pgAvailable = false;
    });
}

export function getStoreMode() {
  return pgAvailable ? 'pgvector' : 'local_json';
}

export function getAllLocalSources() {
  return allLocalSources;
}

export function getSourceById(id) {
  if (sourceByIdMap.has(id)) return sourceByIdMap.get(id);
  const uni = getUniversalSourceById(id);
  return uni ? toLegacyCompatibleSource(uni) : null;
}

export function getDomainsRegistry() {
  return domainsRegistry;
}

export function getStatesRegistry() {
  return statesRegistry;
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function scoreLocalRecord(record, queryTokens, domainSet) {
  let score = 0;
  const catDomain = record.category_domain || record.domain_tag;

  if (domainSet.size > 0) {
    if (domainSet.has(record.domain_tag) || domainSet.has(catDomain)) {
      score += 6;
    }
    if (
      (domainSet.has('schemes_benefits') || domainSet.has('pension')) &&
      (record.domain_tag === 'grievance' || record.domain_tag === 'rti' || record.id.includes('IGRS') || record.id.includes('CPGRAMS'))
    ) {
      score += 4;
    }
    if (
      (domainSet.has('family_safety') || domainSet.has('women_safety')) &&
      (record.domain_tag === 'police' || record.domain_tag === 'legal_aid' || record.id === 'SRC-CEN-BNSS-2023-S173' || record.id === 'SRC-UP-SLSA-DLSA-LKO')
    ) {
      score += 5;
    }
    if (
      (domainSet.has('police_criminal') || domainSet.has('police') || domainSet.has('employment_labour') || domainSet.has('land_property')) &&
      (record.domain_tag === 'legal_aid' || record.id === 'SRC-UP-SLSA-DLSA-LKO' || record.id.includes('NALSA'))
    ) {
      score += 3;
    }
    if (
      domainSet.has('general_other') &&
      ['SRC-CEN-NALSA-TELELAW', 'SRC-UP-IGRS-JANSUNWAI-01', 'SRC-CEN-CPGRAMS-GRIEVANCE', 'SRC-CEN-RTI-2005-S6'].includes(record.id)
    ) {
      score += 6;
    }
  }

  const haystack = `${record.title} ${record.section_ref} ${record.content_en} ${record.content_hi_plain} ${record.colloquial_keywords || ''}`.toLowerCase();
  for (const token of queryTokens) {
    if (haystack.includes(token)) score += 1.8;
  }

  return score;
}

export async function retrieveSources({
  query,
  domain = null,
  domains = [],
  jurisdictionCodes = ['IN-CENTRAL'],
  limit = 8,
  queryEmbedding = null,
}) {
  const allowedJurisdictions = new Set(jurisdictionCodes);
  const domainSet = new Set([domain, ...(Array.isArray(domains) ? domains : [])].filter(Boolean));

  if (pgPool && pgAvailable) {
    try {
      const params = [Array.from(allowedJurisdictions), query || '', limit];
      let sql;
      if (Array.isArray(queryEmbedding) && queryEmbedding.length === 768) {
        params.push(`[${queryEmbedding.join(',')}]`);
        sql = `
          SELECT c.id, d.title, d.doc_type, d.act_or_notification_no, c.section_ref,
                 d.issuing_authority, d.jurisdiction_code, c.domain_tag, c.category_domain,
                 d.publication_date, d.effective_date, d.amendment_status,
                 d.official_url, d.source_version, d.last_verified_at, d.review_status,
                 c.content_en, c.content_hi_plain, c.colloquial_keywords
          FROM legal_chunks c
          JOIN legal_documents d ON d.id = c.document_id
          WHERE d.amendment_status IN ('in_force', 'amended')
            AND d.review_status = 'verified'
            AND d.jurisdiction_code = ANY($1::text[])
          ORDER BY
            (CASE WHEN c.embedding IS NOT NULL THEN 1 - (c.embedding <=> $4::vector) ELSE 0 END) * 0.7
            + ts_rank(c.search_tsv, plainto_tsquery('simple', $2)) * 0.3 DESC
          LIMIT $3
        `;
      } else {
        sql = `
          SELECT c.id, d.title, d.doc_type, d.act_or_notification_no, c.section_ref,
                 d.issuing_authority, d.jurisdiction_code, c.domain_tag, c.category_domain,
                 d.publication_date, d.effective_date, d.amendment_status,
                 d.official_url, d.source_version, d.last_verified_at, d.review_status,
                 c.content_en, c.content_hi_plain, c.colloquial_keywords
          FROM legal_chunks c
          JOIN legal_documents d ON d.id = c.document_id
          WHERE d.amendment_status IN ('in_force', 'amended')
            AND d.review_status = 'verified'
            AND d.jurisdiction_code = ANY($1::text[])
          ORDER BY ts_rank(c.search_tsv, plainto_tsquery('simple', $2)) DESC
          LIMIT $3
        `;
      }

      const result = await pgPool.query(sql, params);
      if (result.rows.length > 0) {
        return result.rows;
      }
    } catch {
      pgAvailable = false;
    }
  }

  const queryTokens = tokenize(query);
  const filtered = allLocalSources.filter(
    (s) =>
      (s.amendment_status === 'in_force' || s.amendment_status === 'amended') &&
      s.review_status === 'verified' &&
      allowedJurisdictions.has(s.jurisdiction_code)
  );

  return filtered
    .map((record) => ({ record, score: scoreLocalRecord(record, queryTokens, domainSet) }))
    .filter((item) => item.score > 0 || domainSet.size === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.record);
}

export function classifyDirectoryServiceType(item) {
  if (item.phone_number && (!item.official_source_url || item.is_emergency || item.category === 'emergency')) {
    return 'helpline';
  }
  const url = String(item.official_source_url || '').toLowerCase();
  const access = String(item.address_or_access || '').toLowerCase();
  if (item.phone_number && (access.includes('call ') || access.includes('helpline'))) {
    return 'helpline';
  }
  if (access.includes('court premises') || access.includes('vikas bhawan') || access.includes('office')) {
    return item.official_source_url ? 'portal' : 'office';
  }
  if (url.startsWith('http')) return 'portal';
  return 'info';
}

export function listSources({
  query = '',
  jurisdiction = null,
  docType = null,
  domain = null,
  includeUniversal = false,
  includeHistorical = false,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  const nowMs = Date.now();
  const isExactSourceIdQuery = /^src-/i.test(q);

  let pool = allLocalSources;
  if (includeUniversal || isExactSourceIdQuery) {
    const uniRecords = getUniversalRegistryEntries({
      includeHistorical: includeHistorical || /^src-hist-/i.test(q),
      includeUnverified: includeUniversal || isExactSourceIdQuery,
    }).map(toLegacyCompatibleSource);

    const byId = new Map(allLocalSources.map((s) => [s.id, s]));
    for (const r of uniRecords) {
      if (!byId.has(r.id)) {
        if (includeUniversal || r.id.toLowerCase() === q) {
          byId.set(r.id, r);
        }
      }
    }
    pool = Array.from(byId.values());
  }

  return pool
    .map((s) => {
      const verifiedMs = Date.parse(s.last_verified_at || '');
      const daysSinceVerified = Number.isFinite(verifiedMs)
        ? Math.max(0, Math.floor((nowMs - verifiedMs) / (1000 * 60 * 60 * 24)))
        : null;
      const sourceCategory =
        s.doc_type === 'act' || s.doc_type === 'constitution' || s.doc_type === 'rule'
          ? 'legislation'
          : s.doc_type === 'scheme'
            ? 'scheme'
            : s.doc_type === 'portal_guide'
              ? 'portal'
              : 'notification';
      const verificationWarning =
        s.review_status !== 'verified' ||
        s.amendment_status === 'repealed' ||
        s.amendment_status === 'superseded' ||
        (daysSinceVerified !== null && daysSinceVerified > 180);

      return {
        ...s,
        source_category: sourceCategory,
        days_since_verified: daysSinceVerified,
        verification_warning: verificationWarning,
      };
    })
    .filter((s) => {
      if (jurisdiction) {
        if (jurisdiction === 'central' && s.jurisdiction_code !== 'IN-CENTRAL') return false;
        if (jurisdiction === 'uttar_pradesh' && !s.jurisdiction_code.startsWith('IN-UP')) return false;
        if (jurisdiction !== 'central' && jurisdiction !== 'uttar_pradesh' && s.jurisdiction_code !== jurisdiction) return false;
      }
      if (docType && s.source_category !== docType && s.doc_type !== docType) return false;
      if (domain && s.domain_tag !== domain && s.category_domain !== domain) return false;
      if (q) {
        const hay = `${s.id} ${s.title} ${s.section_ref} ${s.issuing_authority} ${s.content_en} ${s.content_hi_plain} ${s.colloquial_keywords || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

export function getDirectory({
  query = '',
  jurisdictionCodes = ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO'],
  categories = null,
  domains = null,
  level = null,
  emergencyOnly = false,
} = {}) {
  const allowed = jurisdictionCodes ? new Set(jurisdictionCodes) : null;
  const categorySet = categories && categories.length > 0 ? new Set(categories) : null;
  const domainSet = domains && domains.length > 0 ? new Set(domains) : null;
  const q = String(query || '').trim().toLowerCase();

  return localDirectory
    .filter((item) => {
      if (allowed && !allowed.has(item.jurisdiction_code)) return false;
      if (emergencyOnly && !item.is_emergency) return false;
      if (level && item.level !== level) return false;
      if (categorySet && !categorySet.has(item.category)) return false;
      if (domainSet && !(item.domains || []).some((d) => domainSet.has(d))) return false;

      if (q) {
        const hay = [
          item.service_name_en,
          item.service_name_hi,
          item.description_en,
          item.description_hi,
          item.category,
          item.phone_number,
          item.address_or_access,
          item.official_source_url,
          item.source_name,
          item.jurisdiction_code,
          ...(item.domains || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    })
    .map((item) => ({
      ...item,
      service_type: classifyDirectoryServiceType(item),
    }));
}

export async function closeStore() {
  if (pgPool) {
    await pgPool.end();
  }
}
