import { z } from 'zod';
import { getAllIndiaJurisdictions } from '../knowledge/registry.js';
import { loadRegisteredFeeds } from '../knowledge/ingestion.js';

export const SOURCE_TYPES = [
  'official_website',
  'official_api',
  'document_repository',
  'gazette',
  'pdf_document',
  'structured_dataset',
  'circular_repository',
  'public_service_portal',
];

export const ACCESS_METHODS = [
  'html_page',
  'rest_api',
  'pdf_download',
  'structured_feed',
  'dataset_import',
  'manual_upload',
];

export const UPDATE_FREQUENCIES = ['hourly', 'daily', 'weekly', 'monthly', 'manual'];

// 6-tier source authority & trust classification (Section 4)
export const SOURCE_RELIABILITY_CLASSES = [
  'primary_official_legal',
  'official_government_explanatory',
  'official_service_procedural',
  'authoritative_institutional',
  'secondary_explanatory',
  'unverified_or_unsupported',
];

export const DOCUMENT_STAGES = [
  'enacted_final',
  'draft_or_proposed',
  'operational_guideline',
  'announcement_only',
  'historical_superseded',
];

export const SOURCE_VERIFICATION_STATUSES = [
  'official_source_confirmed',
  'awaiting_review',
  'reviewed',
  'unverified',
];

// All 20 Section 3 source registry fields
export const CollectionSourceSchema = z.object({
  source_id: z.string().trim().min(3).max(80),
  source_name: z.string().trim().min(3).max(240),
  official_url: z.string().url(),
  issuing_authority: z.string().trim().min(2).max(200),
  government_level: z.enum(['central', 'state', 'ut', 'district', 'municipal', 'panchayat', 'court_tribunal', 'public_authority']),
  country: z.string().trim().min(2).max(8).default('IN'),
  state: z.string().nullable().default(null),
  district: z.string().nullable().default(null),
  jurisdiction_code: z.string().trim().min(2).max(40).default('IN-CENTRAL'),
  department: z.string().trim().min(1).max(160).default('General Public Authority'),
  subject: z.string().trim().min(2).max(120),
  source_type: z.enum(SOURCE_TYPES),
  access_method: z.enum(ACCESS_METHODS),
  update_frequency: z.enum(UPDATE_FREQUENCIES).default('weekly'),
  last_checked_at: z.string().nullable().default(null),
  last_successful_sync_at: z.string().nullable().default(null),
  reliability_class: z.enum(SOURCE_RELIABILITY_CLASSES),
  document_stage: z.enum(DOCUMENT_STAGES).default('operational_guideline'),
  verification_status: z.enum(SOURCE_VERIFICATION_STATUSES).default('awaiting_review'),
  active: z.boolean().default(true),
  terms_and_restrictions: z.string().default('Respect robots.txt, rate limits, and official terms of use.'),
  last_known_failure: z.string().nullable().default(null),
  format_hint: z.enum(['html', 'pdf', 'text', 'json', 'csv', 'xml', 'api', 'dataset']).optional(),
});

const indiaData = getAllIndiaJurisdictions();
const validJurisdictionCodes = new Set([
  ...(indiaData.jurisdictions || []).map((j) => j.code),
  'IN-UP-LKO',
]);

export function getValidJurisdictionCodes() {
  return validJurisdictionCodes;
}

export function classifyJurisdictionFromSource(raw = {}) {
  const code = String(raw.jurisdiction_code || '').trim().toUpperCase();
  if (code) {
    if (code === 'IN-CENTRAL') {
      return { jurisdiction_code: 'IN-CENTRAL', government_level: raw.government_level || 'central', state: null, district: null, valid: true };
    }
    const baseCode = code.split('-').slice(0, 2).join('-');
    const matched = (indiaData.jurisdictions || []).find((j) => j.code === code || j.code === baseCode);
    if (matched) {
      const hasDistrict = code.split('-').length >= 3;
      return {
        jurisdiction_code: code,
        government_level: raw.government_level || (hasDistrict ? 'district' : matched.level),
        state: raw.state ?? matched.name_en,
        district: raw.district ?? (code === 'IN-UP-LKO' ? 'Lucknow' : null),
        valid: true,
      };
    }
    return {
      jurisdiction_code: code,
      government_level: raw.government_level || 'state',
      state: raw.state ?? null,
      district: raw.district ?? null,
      valid: false,
    };
  }

  const stateInput = String(raw.state || '').trim().toLowerCase();
  if (stateInput) {
    const matched = (indiaData.jurisdictions || []).find(
      (j) =>
        j.name_en.toLowerCase() === stateInput ||
        j.slug === stateInput ||
        (j.aliases || []).some((a) => a.toLowerCase() === stateInput)
    );
    if (matched) {
      const dist = raw.district ? String(raw.district).trim() : null;
      const distSuffix = dist ? `-${dist.slice(0, 3).toUpperCase()}` : '';
      return {
        jurisdiction_code: dist && matched.code === 'IN-UP' && dist.toLowerCase() === 'lucknow' ? 'IN-UP-LKO' : `${matched.code}${distSuffix}`,
        government_level: raw.government_level || (dist ? 'district' : matched.level),
        state: matched.name_en,
        district: dist,
        valid: true,
      };
    }
    return { jurisdiction_code: 'INVALID', government_level: raw.government_level || 'state', state: raw.state, district: raw.district ?? null, valid: false };
  }

  return { jurisdiction_code: 'IN-CENTRAL', government_level: raw.government_level || 'central', state: null, district: null, valid: true };
}

export function classifySourceAuthority({ sourceType, docType = '', documentStage = 'operational_guideline', isOfficialDomain = true }) {
  if (!isOfficialDomain) {
    return 'unverified_or_unsupported';
  }
  if (
    documentStage === 'enacted_final' &&
    ['gazette', 'document_repository'].includes(sourceType) &&
    ['act', 'rule', 'notification', 'constitution', 'judgment'].includes(docType)
  ) {
    return 'primary_official_legal';
  }
  if (sourceType === 'gazette' || ['act', 'rule', 'notification'].includes(docType)) {
    return documentStage === 'enacted_final' ? 'primary_official_legal' : 'official_government_explanatory';
  }
  if (sourceType === 'public_service_portal' || sourceType === 'official_api') {
    return 'official_service_procedural';
  }
  if (sourceType === 'structured_dataset' || sourceType === 'circular_repository') {
    return 'authoritative_institutional';
  }
  return 'official_government_explanatory';
}

export function buildSeedCollectionSources() {
  const feeds = loadRegisteredFeeds();
  const seeded = feeds.map((f) =>
    CollectionSourceSchema.parse({
      source_id: f.feed_id,
      source_name: f.source_name,
      official_url: f.official_url,
      issuing_authority: f.issuing_authority,
      government_level: f.government_level || 'central',
      country: 'IN',
      state: f.jurisdiction_code?.startsWith('IN-UP') ? 'Uttar Pradesh' : null,
      district: f.jurisdiction_code === 'IN-UP-LKO' ? 'Lucknow' : null,
      jurisdiction_code: f.jurisdiction_code || 'IN-CENTRAL',
      department: f.issuing_authority,
      subject: (f.subjects || ['public_services'])[0],
      source_type:
        f.feed_id.includes('INDIACODE')
          ? 'document_repository'
          : f.feed_id.includes('EGAZETTE')
            ? 'gazette'
            : f.connector === 'structured_dataset'
              ? 'structured_dataset'
              : 'public_service_portal',
      access_method: f.connector === 'structured_dataset' ? 'dataset_import' : 'html_page',
      update_frequency: (f.check_interval_hours || 72) <= 24 ? 'daily' : 'weekly',
      reliability_class: classifySourceAuthority({
        sourceType: f.feed_id.includes('EGAZETTE') ? 'gazette' : 'public_service_portal',
        docType: f.doc_type,
        documentStage: f.doc_type === 'act' ? 'enacted_final' : 'operational_guideline',
        isOfficialDomain: true,
      }),
      document_stage: f.doc_type === 'act' ? 'enacted_final' : 'operational_guideline',
      verification_status: 'official_source_confirmed',
      active: true,
      format_hint: f.connector === 'structured_dataset' ? 'json' : 'html',
    })
  );

  // Add Lucknow District priority seed cleanly through the same data-driven schema
  seeded.push(
    CollectionSourceSchema.parse({
      source_id: 'COL-UP-LKO-NIC',
      source_name: 'District Lucknow Official Administration Portal',
      official_url: 'https://lucknow.nic.in/',
      issuing_authority: 'District Magistrate / District Administration, Lucknow',
      government_level: 'district',
      country: 'IN',
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      jurisdiction_code: 'IN-UP-LKO',
      department: 'District Administration',
      subject: 'district_services',
      source_type: 'official_website',
      access_method: 'html_page',
      update_frequency: 'weekly',
      reliability_class: 'official_service_procedural',
      document_stage: 'operational_guideline',
      verification_status: 'official_source_confirmed',
      active: true,
      format_hint: 'html',
    })
  );

  return seeded;
}
