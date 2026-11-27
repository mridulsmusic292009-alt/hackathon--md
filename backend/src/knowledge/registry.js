import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../config.js';

export const GOVERNMENT_LEVELS = ['central', 'state', 'ut', 'district', 'local', 'court_tribunal'];
export const AUTHORITY_LEVELS = [
  'primary_statute',
  'subordinate_legislation',
  'official_notification',
  'regulator_guideline',
  'official_portal',
  'framework_and_civil',
  'administrative_guidance',
  'historical_statute',
  'historical_portal',
  'external_discovered',
];
export const VERIFICATION_STATUSES = ['verified', 'legal_reviewed', 'ingested_unverified', 'discovered_unverified', 'draft'];
export const RETRIEVAL_STATUSES = ['active', 'historical_reference_only', 'paused', 'failed'];
export const ACTIVE_STATUSES = ['active', 'amended', 'superseded', 'repealed'];

export const PassageSchema = z.object({
  passage_id: z.string().min(1),
  section: z.string().min(1),
  text_en: z.string().min(1),
  text_hi: z.string().default(''),
});

export const UniversalSourceSchema = z.object({
  source_id: z.string().min(1),
  source_name: z.string().min(1),
  official_url: z.string().url(),
  issuing_authority: z.string().min(1),
  government_level: z.enum(GOVERNMENT_LEVELS),
  jurisdiction_code: z.string().min(1),
  state: z.string().nullable(),
  district: z.string().nullable(),
  subjects: z.array(z.string()).min(1),
  doc_type: z.string().min(1),
  publication_date: z.string().nullable().default(null),
  effective_date: z.string().nullable().default(null),
  last_checked_at: z.string().min(1),
  last_updated_at: z.string().min(1),
  authority_level: z.enum(AUTHORITY_LEVELS),
  verification_status: z.enum(VERIFICATION_STATUSES),
  retrieval_status: z.enum(RETRIEVAL_STATUSES),
  document_version: z.string().min(1),
  active_status: z.enum(ACTIVE_STATUSES),
  superseded_by_id: z.string().nullable().default(null),
  historical_relevance_note: z.string().nullable().default(null),
  section_ref: z.string().default(''),
  domain_tag: z.string().default('public_services'),
  category_domain: z.string().default('public_services'),
  content_en: z.string().min(1),
  content_hi_plain: z.string().default(''),
  colloquial_keywords: z.string().default(''),
  content_hash: z.string().min(1),
  version_history: z.array(z.any()).default([]),
  passages: z.array(PassageSchema).default([]),
  origin: z.enum(['curated_legacy', 'curated_universal', 'curated_historical', 'ingested', 'manual_api']).default('curated_universal'),
});

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

export function computeContentHash(text) {
  return crypto.createHash('sha256').update(String(text || '')).digest('hex');
}

function inferGovLevel(record) {
  if (record.government_level) return record.government_level;
  const jc = String(record.jurisdiction_code || 'IN-CENTRAL');
  if (jc === 'IN-CENTRAL') return 'central';
  if (jc.split('-').length >= 3) return 'district';
  return 'state';
}

function inferAuthorityLevel(record) {
  if (record.authority_level) return record.authority_level;
  if (record.amendment_status === 'repealed') return 'historical_statute';
  if (record.amendment_status === 'superseded') return 'historical_portal';
  if (record.doc_type === 'act' || record.doc_type === 'constitution') return 'primary_statute';
  if (record.doc_type === 'rule') return 'subordinate_legislation';
  if (record.doc_type === 'notification' || record.doc_type === 'circular') return 'official_notification';
  if (record.doc_type === 'scheme') return 'regulator_guideline';
  return 'official_portal';
}

function inferActiveStatus(record) {
  if (record.active_status) return record.active_status;
  if (record.amendment_status === 'repealed') return 'repealed';
  if (record.amendment_status === 'superseded') return 'superseded';
  if (record.amendment_status === 'amended') return 'amended';
  return 'active';
}

function buildDefaultPassages(record) {
  if (Array.isArray(record.passages) && record.passages.length > 0) {
    return record.passages;
  }
  const id = record.source_id || record.id;
  return [
    {
      passage_id: `${id}#P1`,
      section: record.section_ref || record.title || record.source_name || 'Overview',
      text_en: record.content_en || '',
      text_hi: record.content_hi_plain || '',
    },
  ];
}

const jurisdictionsIndiaPath = path.join(config.repoRoot, 'legal-knowledge', 'registry', 'jurisdictions_india.json');
const jurisdictionsIndiaData = readJson(jurisdictionsIndiaPath);
const jurisdictionByCode = new Map(
  (jurisdictionsIndiaData.jurisdictions || []).map((j) => [j.code, j])
);

export function normalizeToUniversalRecord(raw, origin = 'curated_universal') {
  const id = raw.source_id || raw.id;
  const title = raw.source_name || raw.title;
  const jc = raw.jurisdiction_code || 'IN-CENTRAL';
  const jMeta = jurisdictionByCode.get(jc) || null;
  const govLevel = inferGovLevel(raw);
  const stateVal =
    raw.state !== undefined
      ? raw.state
      : jc === 'IN-CENTRAL'
        ? null
        : jMeta?.slug || (jc.startsWith('IN-UP') ? 'uttar_pradesh' : null);
  const districtVal =
    raw.district !== undefined
      ? raw.district
      : jc === 'IN-UP-LKO'
        ? 'Lucknow'
        : null;

  const subjects =
    Array.isArray(raw.subjects) && raw.subjects.length > 0
      ? raw.subjects
      : Array.from(new Set([raw.category_domain, raw.domain_tag].filter(Boolean)));

  const activeStatus = inferActiveStatus(raw);
  const isHistorical = activeStatus === 'superseded' || activeStatus === 'repealed';
  const lastVerified = raw.last_verified_at || raw.last_checked_at || new Date().toISOString().slice(0, 10);

  const normalized = {
    source_id: id,
    source_name: title,
    official_url: raw.official_url,
    issuing_authority: raw.issuing_authority,
    government_level: govLevel,
    jurisdiction_code: jc,
    state: stateVal,
    district: districtVal,
    subjects: subjects.length > 0 ? subjects : ['general_other'],
    doc_type: raw.doc_type || 'portal_guide',
    publication_date: raw.publication_date || null,
    effective_date: raw.effective_date || null,
    last_checked_at: raw.last_checked_at || lastVerified,
    last_updated_at: raw.last_updated_at || lastVerified,
    authority_level: inferAuthorityLevel(raw),
    // Hard reliability rule: never auto-verify runtime-ingested or external records
    verification_status:
      origin === 'ingested' || origin === 'manual_api'
        ? raw.verification_status === 'legal_reviewed'
          ? 'legal_reviewed'
          : 'ingested_unverified'
        : raw.verification_status || raw.review_status || 'verified',
    retrieval_status: raw.retrieval_status || (isHistorical ? 'historical_reference_only' : 'active'),
    document_version: String(raw.document_version || raw.source_version || '1.0.0'),
    active_status: activeStatus,
    superseded_by_id: raw.superseded_by_id || null,
    historical_relevance_note: raw.historical_relevance_note || null,
    section_ref: raw.section_ref || '',
    domain_tag: raw.domain_tag || subjects[0] || 'public_services',
    category_domain: raw.category_domain || raw.domain_tag || subjects[0] || 'public_services',
    content_en: raw.content_en,
    content_hi_plain: raw.content_hi_plain || raw.content_en,
    colloquial_keywords: raw.colloquial_keywords || '',
    content_hash: raw.content_hash || computeContentHash(`${title}|${raw.section_ref || ''}|${raw.content_en}`),
    version_history: Array.isArray(raw.version_history) ? raw.version_history : [],
    passages: buildDefaultPassages({ ...raw, source_id: id, source_name: title }),
    origin,
  };

  return UniversalSourceSchema.parse(normalized);
}

// Convert universal record back to legacy retriever/validator shape without losing metadata
export function toLegacyCompatibleSource(uni) {
  return {
    id: uni.source_id,
    title: uni.source_name,
    doc_type: uni.doc_type,
    act_or_notification_no: uni.document_version,
    section_ref: uni.section_ref || uni.subjects.join(', '),
    issuing_authority: uni.issuing_authority,
    jurisdiction_code: uni.jurisdiction_code,
    domain_tag: uni.domain_tag,
    category_domain: uni.category_domain,
    publication_date: uni.publication_date,
    effective_date: uni.effective_date || uni.last_updated_at,
    amendment_status:
      uni.active_status === 'active'
        ? 'in_force'
        : uni.active_status,
    official_url: uni.official_url,
    source_version: uni.document_version,
    last_verified_at: uni.last_checked_at,
    review_status: uni.verification_status === 'verified' ? 'verified' : uni.verification_status,
    content_en: uni.content_en,
    content_hi_plain: uni.content_hi_plain,
    colloquial_keywords: uni.colloquial_keywords,
    // Universal metadata preserved
    government_level: uni.government_level,
    state: uni.state,
    district: uni.district,
    subjects: uni.subjects,
    last_checked_at: uni.last_checked_at,
    last_updated_at: uni.last_updated_at,
    authority_level: uni.authority_level,
    verification_status: uni.verification_status,
    retrieval_status: uni.retrieval_status,
    document_version: uni.document_version,
    active_status: uni.active_status,
    superseded_by_id: uni.superseded_by_id,
    historical_relevance_note: uni.historical_relevance_note,
    passages: uni.passages,
    origin: uni.origin,
  };
}

// Initialize registry from legacy curated packs + universal corpus + historical records
const legacyDir = path.join(config.repoRoot, 'legal-knowledge', 'sources');
const universalIndexPath = path.join(config.repoRoot, 'legal-knowledge', 'universal', 'sources_index.json');
const historicalIndexPath = path.join(config.repoRoot, 'legal-knowledge', 'universal', 'historical_sources.json');

const legacyFiles = fs.readdirSync(legacyDir).filter((f) => f.endsWith('.json')).sort();
const legacyRaw = legacyFiles.flatMap((f) => readJson(path.join(legacyDir, f)));
const universalRaw = fs.existsSync(universalIndexPath) ? readJson(universalIndexPath) : [];
const historicalRaw = fs.existsSync(historicalIndexPath) ? readJson(historicalIndexPath) : [];

const registryMap = new Map();
const conflictsRegistry = [];

for (const r of legacyRaw) {
  const rec = normalizeToUniversalRecord(r, 'curated_legacy');
  registryMap.set(rec.source_id, rec);
}
for (const r of universalRaw) {
  const rec = normalizeToUniversalRecord(r, 'curated_universal');
  registryMap.set(rec.source_id, rec);
}
for (const r of historicalRaw) {
  const rec = normalizeToUniversalRecord(r, 'curated_historical');
  registryMap.set(rec.source_id, rec);
}

export function getAllIndiaJurisdictions() {
  return jurisdictionsIndiaData;
}

export function getJurisdictionMeta(code) {
  return jurisdictionByCode.get(code) || null;
}

export function getUniversalRegistryEntries({
  includeHistorical = true,
  includeUnverified = true,
  jurisdiction = null,
  governmentLevel = null,
  subject = null,
  docType = null,
  activeStatus = null,
  query = '',
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return Array.from(registryMap.values()).filter((s) => {
    if (!includeHistorical && (s.active_status === 'superseded' || s.active_status === 'repealed')) return false;
    if (!includeUnverified && s.verification_status !== 'verified') return false;
    if (jurisdiction) {
      if (jurisdiction === 'central' && s.jurisdiction_code !== 'IN-CENTRAL') return false;
      if (jurisdiction === 'uttar_pradesh' && !s.jurisdiction_code.startsWith('IN-UP')) return false;
      if (jurisdiction !== 'central' && jurisdiction !== 'uttar_pradesh' && s.jurisdiction_code !== jurisdiction) return false;
    }
    if (governmentLevel && s.government_level !== governmentLevel) return false;
    if (subject && !s.subjects.includes(subject) && s.domain_tag !== subject && s.category_domain !== subject) return false;
    if (docType && s.doc_type !== docType) return false;
    if (activeStatus && s.active_status !== activeStatus) return false;
    if (q) {
      const hay = `${s.source_id} ${s.source_name} ${s.section_ref} ${s.issuing_authority} ${s.subjects.join(' ')} ${s.content_en} ${s.content_hi_plain} ${s.colloquial_keywords}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getUniversalSourceById(sourceId) {
  return registryMap.get(sourceId) || null;
}

function bumpPatchVersion(ver) {
  const parts = String(ver || '1.0.0').split('.').map((n) => Number(n));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
  }
  return `${ver}-rev`;
}

export function detectConflictsForRecord(candidate) {
  const newConflicts = [];
  for (const existing of registryMap.values()) {
    if (existing.source_id === candidate.source_id) continue;
    if (existing.active_status === 'superseded' || existing.active_status === 'repealed') continue;
    if (candidate.active_status === 'superseded' || candidate.active_status === 'repealed') continue;

    const sameJurisdiction = existing.jurisdiction_code === candidate.jurisdiction_code;
    const sharedSubjects = existing.subjects.filter((sub) => candidate.subjects.includes(sub));
    if (!sameJurisdiction || sharedSubjects.length === 0) continue;

    // Detect conflicting official URLs for the same named portal/scheme or conflicting helpline numbers
    const existingHost = new URL(existing.official_url).hostname.replace(/^www\./, '');
    const candHost = new URL(candidate.official_url).hostname.replace(/^www\./, '');
    const sameSubjectTitleOverlap =
      existing.source_name.toLowerCase().split(/\s+/).filter((w) => w.length > 4 && candidate.source_name.toLowerCase().includes(w)).length >= 2;

    const existingPhones = new Set((existing.content_en.match(/\b(?:112|181|1090|1098|1930|1915|14567|14555|15100|1947|1912|1076|139|1950|14416|14448)\b/g) || []));
    const candPhones = new Set((candidate.content_en.match(/\b(?:112|181|1090|1098|1930|1915|14567|14555|15100|1947|1912|1076|139|1950|14416|14448)\b/g) || []));
    const phoneMismatch =
      existingPhones.size > 0 &&
      candPhones.size > 0 &&
      Array.from(candPhones).some((p) => !existingPhones.has(p));

    if ((sameSubjectTitleOverlap && existingHost !== candHost) || (sameSubjectTitleOverlap && phoneMismatch)) {
      const conflict = {
        conflict_id: `CONF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        detected_at: new Date().toISOString(),
        jurisdiction_code: candidate.jurisdiction_code,
        subjects: sharedSubjects,
        source_a: existing.source_id,
        source_b: candidate.source_id,
        reason:
          existingHost !== candHost
            ? `Conflicting official URLs (${existingHost} vs ${candHost}) for overlapping subject "${sharedSubjects[0]}"`
            : `Conflicting helpline numbers cited for "${sharedSubjects[0]}"`,
        status: 'needs_review',
      };
      newConflicts.push(conflict);
      const alreadyLogged = conflictsRegistry.some(
        (c) =>
          (c.source_a === conflict.source_a && c.source_b === conflict.source_b) ||
          (c.source_a === conflict.source_b && c.source_b === conflict.source_a)
      );
      if (!alreadyLogged) {
        conflictsRegistry.push(conflict);
      }
    }
  }
  return newConflicts;
}

export function registerOrUpdateUniversalSource(rawInput, { origin = 'ingested' } = {}) {
  const existing = registryMap.get(rawInput.source_id || rawInput.id);
  const nowDate = new Date().toISOString().slice(0, 10);

  if (existing) {
    const incomingHash = computeContentHash(
      `${rawInput.source_name || rawInput.title || existing.source_name}|${rawInput.section_ref || existing.section_ref}|${rawInput.content_en || existing.content_en}`
    );
    if (incomingHash === existing.content_hash) {
      const checked = {
        ...existing,
        last_checked_at: nowDate,
      };
      registryMap.set(checked.source_id, checked);
      return { action: 'unchanged', source: checked, conflicts: [] };
    }

    const archivedVersion = {
      document_version: existing.document_version,
      content_hash: existing.content_hash,
      archived_at: new Date().toISOString(),
      official_url: existing.official_url,
      verification_status: existing.verification_status,
    };

    const updated = normalizeToUniversalRecord(
      {
        ...existing,
        ...rawInput,
        source_id: existing.source_id,
        last_checked_at: nowDate,
        last_updated_at: nowDate,
        document_version: rawInput.document_version || bumpPatchVersion(existing.document_version),
        // Any changed content from ingestion resets verification until human legal review
        verification_status: origin === 'curated_universal' ? rawInput.verification_status || existing.verification_status : 'ingested_unverified',
        version_history: [...existing.version_history, archivedVersion],
      },
      origin
    );
    registryMap.set(updated.source_id, updated);
    const conflicts = detectConflictsForRecord(updated);
    return { action: 'updated', source: updated, conflicts };
  }

  const created = normalizeToUniversalRecord(
    {
      ...rawInput,
      last_checked_at: rawInput.last_checked_at || nowDate,
      last_updated_at: rawInput.last_updated_at || nowDate,
    },
    origin
  );
  registryMap.set(created.source_id, created);
  const conflicts = detectConflictsForRecord(created);
  return { action: 'created', source: created, conflicts };
}

export function markSourceSuperseded(oldSourceId, supersededById, note = null) {
  const oldRec = registryMap.get(oldSourceId);
  if (!oldRec) return null;
  const updated = {
    ...oldRec,
    active_status: 'superseded',
    retrieval_status: 'historical_reference_only',
    superseded_by_id: supersededById,
    historical_relevance_note:
      note || `Superseded by ${supersededById} on ${new Date().toISOString().slice(0, 10)}. Retained for historical reference only.`,
    last_checked_at: new Date().toISOString().slice(0, 10),
  };
  registryMap.set(oldSourceId, updated);
  return updated;
}

export function getRecordedConflicts() {
  return [...conflictsRegistry];
}

export function getConflictsForSourceIds(sourceIds = []) {
  const idSet = new Set(sourceIds);
  return conflictsRegistry.filter((c) => idSet.has(c.source_a) || idSet.has(c.source_b));
}

export function removeRuntimeSourceForTests(sourceId) {
  const rec = registryMap.get(sourceId);
  if (rec && (rec.origin === 'ingested' || rec.origin === 'manual_api')) {
    registryMap.delete(sourceId);
    return true;
  }
  return false;
}
