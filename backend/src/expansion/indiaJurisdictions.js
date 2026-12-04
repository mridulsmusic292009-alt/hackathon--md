import { z } from 'zod';
import { getAllIndiaJurisdictions, getUniversalRegistryEntries } from '../knowledge/registry.js';
import { getDefaultCollectionStorage } from '../collection/storage.js';
import { getDirectory } from '../rag/store.js';
import { registerKnowledgeProvider } from '../knowledge/providers.js';
import { validateKnowledgeProvider } from '../knowledge/contracts.js';

export const STATE_COVERAGE_STATUSES = [
  'not_researched',
  'sources_identified',
  'sources_collected',
  'processing',
  'awaiting_verification',
  'partially_covered',
  'verified_for_specified_subjects',
  'periodic_review_required',
];

export const LOCAL_AUTHORITY_TIERS = [
  'district',
  'municipal',
  'panchayat',
  'state_department',
  'public_authority',
  'court_tribunal',
];

const StatePackageSchema = z.object({
  jurisdiction_code: z.string().trim().min(4).max(30),
  state_name: z.string().trim().min(2).max(120),
  official_sources: z
    .array(
      z.object({
        source_id: z.string().min(2),
        title: z.string().min(2),
        official_url: z.string().url(),
        subject: z.string().default('general'),
      })
    )
    .default([]),
  departments: z.array(z.string().min(2)).default([]),
  schemes: z.array(z.object({ name: z.string().min(2), official_url: z.string().url().optional() })).default([]),
  legislation: z.array(z.object({ title: z.string().min(2), year: z.number().int().optional() })).default([]),
  citizen_portals: z.array(z.object({ name: z.string().min(2), url: z.string().url() })).default([]),
  grievance_procedures: z.array(z.string().min(2)).default([]),
  district_authorities: z.array(z.string().min(2)).default([]),
  local_guidance: z.array(z.string().min(2)).default([]),
});

export function buildJurisdictionIdentifier({ stateCode, districtCode = null, localTier = null } = {}) {
  const base = String(stateCode || 'IN-CENTRAL').trim().toUpperCase();
  const withDist = districtCode ? `${base}-${String(districtCode).trim().toUpperCase()}` : base;
  if (localTier) {
    if (!LOCAL_AUTHORITY_TIERS.includes(localTier)) {
      throw new Error(`Invalid local authority tier "${localTier}"`);
    }
    return `${withDist}:${localTier}`;
  }
  return withDist;
}

export function resolveOverlappingJurisdictions(identifier) {
  const raw = String(identifier || 'IN-CENTRAL').trim();
  const [rawGeo, rawTier] = raw.split(':');
  const geoPart = rawGeo.toUpperCase();
  const normalizedFull = rawTier ? `${geoPart}:${rawTier.toLowerCase()}` : geoPart;
  const parts = geoPart.split('-');
  const chain = [normalizedFull];

  if (rawTier && !chain.includes(geoPart)) {
    chain.push(geoPart);
  }
  if (parts.length >= 3) {
    const stateCode = `${parts[0]}-${parts[1]}`;
    if (!chain.includes(stateCode)) chain.push(stateCode);
  }
  if (!chain.includes('IN-CENTRAL')) {
    chain.push('IN-CENTRAL');
  }
  return chain;
}

export class StateExpansionRegistry {
  constructor() {
    this.indiaData = getAllIndiaJurisdictions();
    this.statePackages = new Map(); // jurisdiction_code -> pkg
    this.stateProviders = new Map(); // jurisdiction_code -> provider_id
    this.customStatuses = new Map(); // jurisdiction_code -> status override
  }

  listAllJurisdictions() {
    return (this.indiaData.jurisdictions || []).map((j) => ({
      ...j,
      coverage: this.assessStateCoverage(j.code),
    }));
  }

  registerStateProvider(jurisdictionCode, provider) {
    const validated = validateKnowledgeProvider(provider);
    registerKnowledgeProvider(validated);
    this.stateProviders.set(String(jurisdictionCode).toUpperCase(), validated.id);
    return { jurisdiction_code: String(jurisdictionCode).toUpperCase(), provider_id: validated.id };
  }

  registerStatePackage(rawPkg) {
    const parsed = StatePackageSchema.parse(rawPkg);
    const code = parsed.jurisdiction_code.toUpperCase();
    const known = (this.indiaData.jurisdictions || []).find((j) => j.code === code);
    if (!known) {
      throw new Error(`Unknown Indian jurisdiction code "${code}"`);
    }

    // Never auto-mark a newly registered state package as verified
    const status = parsed.official_sources.length > 0 ? 'awaiting_verification' : 'sources_identified';
    const record = {
      ...parsed,
      jurisdiction_code: code,
      verification_status: 'awaiting_verification',
      coverage_status: status,
      updated_at: new Date().toISOString(),
    };
    this.statePackages.set(code, record);
    this.customStatuses.set(code, status);
    return record;
  }

  assessStateCoverage(code) {
    const jCode = String(code || 'IN-CENTRAL').toUpperCase();
    const meta = (this.indiaData.jurisdictions || []).find((j) => j.code === jCode || jCode.startsWith(`${j.code}-`));
    const universalEntries = getUniversalRegistryEntries({ includeHistorical: false, includeUnverified: true });
    const collectedDocs = getDefaultCollectionStorage().listDocuments();
    const directoryContacts = getDirectory({ jurisdictionCodes: [jCode] });

    const verifiedUniversal = universalEntries.filter(
      (u) => u.jurisdiction_code === jCode && u.verification_status === 'verified'
    );
    const unverifiedCollected = collectedDocs.filter(
      (d) => d.jurisdiction_code === jCode && d.verification_status !== 'official_source_confirmed'
    );
    const pkg = this.statePackages.get(jCode) || null;

    let status = 'not_researched';
    if (this.customStatuses.has(jCode) && verifiedUniversal.length === 0) {
      status = this.customStatuses.get(jCode);
    } else if (verifiedUniversal.length > 0 && meta?.state_verified) {
      status = 'verified_for_specified_subjects';
    } else if (verifiedUniversal.length > 0) {
      status = 'partially_covered';
    } else if (unverifiedCollected.length > 0 || (pkg && pkg.official_sources.length > 0)) {
      status = 'awaiting_verification';
    } else if (meta?.official_portal_url) {
      status = 'sources_identified';
    }

    const supportedSubjects = Array.from(
      new Set(verifiedUniversal.flatMap((u) => u.subjects || []))
    );

    return {
      jurisdiction_code: jCode,
      name_en: meta?.name_en || jCode,
      level: meta?.level || 'state',
      status,
      state_verified: Boolean(meta?.state_verified && verifiedUniversal.length > 0),
      verified_sources_count: verifiedUniversal.length,
      collected_unverified_count: unverifiedCollected.length,
      directory_contacts_count: directoryContacts.length,
      supported_subjects: supportedSubjects,
      has_state_package: Boolean(pkg),
      registered_provider_id: this.stateProviders.get(jCode) || null,
      official_portal_url: meta?.official_portal_url || null,
    };
  }

  getAllIndiaCoverageReport() {
    const all = (this.indiaData.jurisdictions || []).map((j) => this.assessStateCoverage(j.code));
    const statusBreakdown = {};
    for (const st of STATE_COVERAGE_STATUSES) statusBreakdown[st] = 0;
    for (const item of all) {
      statusBreakdown[item.status] = (statusBreakdown[item.status] || 0) + 1;
    }

    const verifiedList = all.filter((x) => x.status === 'verified_for_specified_subjects');
    return {
      generated_at: new Date().toISOString(),
      total_tracked_jurisdictions: all.length,
      verified_jurisdictions_count: verifiedList.length,
      verified_jurisdiction_codes: verifiedList.map((x) => x.jurisdiction_code),
      pan_india_fully_verified: false,
      local_governance_tiers: this.indiaData.local_governance_tiers || [],
      status_breakdown: statusBreakdown,
      jurisdictions: all,
    };
  }
}

let defaultRegistry = null;

export function getDefaultStateExpansionRegistry() {
  if (!defaultRegistry) {
    defaultRegistry = new StateExpansionRegistry();
  }
  return defaultRegistry;
}
