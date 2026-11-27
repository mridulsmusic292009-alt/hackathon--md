import { getIngestionStatus } from './ingestion.js';
import {
  getAllIndiaJurisdictions,
  getRecordedConflicts,
  getUniversalRegistryEntries,
} from './registry.js';

const retrievalFailureMetrics = {
  total_insufficient_or_failed: 0,
  by_jurisdiction: {},
  recent_tags: [],
};

export function recordRetrievalFailure({ jurisdictionCode = 'UNKNOWN', subjects = [] } = {}) {
  retrievalFailureMetrics.total_insufficient_or_failed += 1;
  retrievalFailureMetrics.by_jurisdiction[jurisdictionCode] =
    (retrievalFailureMetrics.by_jurisdiction[jurisdictionCode] || 0) + 1;
  retrievalFailureMetrics.recent_tags.unshift({
    at: new Date().toISOString(),
    jurisdiction_code: jurisdictionCode,
    subjects: Array.isArray(subjects) ? subjects.slice(0, 5) : [],
  });
  if (retrievalFailureMetrics.recent_tags.length > 30) {
    retrievalFailureMetrics.recent_tags.pop();
  }
}

export function getCoverageDashboard() {
  const allSources = getUniversalRegistryEntries({ includeHistorical: true, includeUnverified: true });
  const activeSources = allSources.filter((s) => s.active_status === 'active' || s.active_status === 'amended');
  const historicalSources = allSources.filter((s) => s.active_status === 'superseded' || s.active_status === 'repealed');
  const verifiedSources = activeSources.filter((s) => s.verification_status === 'verified');
  const awaitingVerification = activeSources.filter(
    (s) => s.verification_status === 'ingested_unverified' || s.verification_status === 'discovered_unverified' || s.verification_status === 'draft'
  );

  const nowMs = Date.now();
  const outdatedDocuments = activeSources.filter((s) => {
    const ms = Date.parse(s.last_checked_at || '');
    return !Number.isFinite(ms) || (nowMs - ms) / (1000 * 60 * 60 * 24) > 180;
  });

  const indiaData = getAllIndiaJurisdictions();
  const jurisdictions = indiaData.jurisdictions || [];
  const stateEntries = jurisdictions.filter((j) => j.level === 'state');
  const utEntries = jurisdictions.filter((j) => j.level === 'ut');

  const sourceCountByJurisdiction = new Map();
  for (const s of activeSources) {
    sourceCountByJurisdiction.set(s.jurisdiction_code, (sourceCountByJurisdiction.get(s.jurisdiction_code) || 0) + 1);
  }

  const jurisdictionBreakdown = jurisdictions.map((j) => ({
    code: j.code,
    name_en: j.name_en,
    level: j.level,
    state_verified: Boolean(j.state_verified),
    central_laws_applicable: Boolean(j.central_laws_applicable),
    indexed_sources_count: sourceCountByJurisdiction.get(j.code) || 0,
    official_portal_url: j.official_portal_url,
    coverage_status: j.state_verified
      ? 'verified_pack'
      : (sourceCountByJurisdiction.get(j.code) || 0) > 0
        ? 'ingested_unverified'
        : 'central_applicable_state_unverified',
  }));

  const unsupportedJurisdictions = jurisdictionBreakdown
    .filter((j) => !j.state_verified)
    .map((j) => ({ code: j.code, name_en: j.name_en, level: j.level }));

  const ingestionStatus = getIngestionStatus();
  const conflicts = getRecordedConflicts();

  return {
    generated_at: new Date().toISOString(),
    summary: {
      available_sources: allSources.length,
      indexed_documents: activeSources.length,
      verified_sources: verifiedSources.length,
      historical_superseded_documents: historicalSources.length,
      sources_awaiting_verification: awaitingVerification.length,
      outdated_documents: outdatedDocuments.length,
      failed_ingestion_jobs: ingestionStatus.failed_jobs_count,
      active_conflicts: conflicts.filter((c) => c.status === 'needs_review').length,
      unsupported_jurisdictions_count: unsupportedJurisdictions.length,
      retrieval_failures_count: retrievalFailureMetrics.total_insufficient_or_failed,
      last_successful_sync: ingestionStatus.last_successful_sync,
    },
    india_coverage_counts: {
      central: 1,
      states_tracked: stateEntries.length,
      uts_tracked: utEntries.length,
      verified_state_packs: jurisdictionBreakdown.filter((j) => j.level === 'state' && j.state_verified).length,
      local_tiers: (indiaData.local_governance_tiers || []).map((t) => t.code),
    },
    unsupported_jurisdictions: unsupportedJurisdictions,
    outdated_source_ids: outdatedDocuments.map((s) => s.source_id),
    awaiting_verification_ids: awaitingVerification.map((s) => s.source_id),
    jurisdiction_breakdown: jurisdictionBreakdown,
    ingestion: ingestionStatus,
    conflicts,
    retrieval_failures: { ...retrievalFailureMetrics },
  };
}
