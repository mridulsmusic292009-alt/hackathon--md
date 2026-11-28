export const SOURCE_BINDING_TIERS = [
  'binding_legislation_and_rules',
  'government_notification',
  'official_procedural_guidance',
  'departmental_explanation',
  'institutional_guidance',
  'secondary_commentary',
];

export function classifySourceBindingTier(source = {}) {
  const docType = String(source.doc_type || source.document_type || '').toLowerCase();
  const authLevel = String(source.authority_level || source.reliability_class || '').toLowerCase();

  if (authLevel === 'primary_statute' || authLevel === 'primary_official_legal' || authLevel === 'subordinate_legislation' || ['act', 'rule', 'constitution'].includes(docType)) {
    return 'binding_legislation_and_rules';
  }
  if (authLevel === 'official_notification' || ['notification', 'gazette', 'circular'].includes(docType)) {
    return 'government_notification';
  }
  if (authLevel === 'official_service_procedural' || authLevel === 'official_portal' || authLevel === 'regulator_guideline' || ['portal_guide', 'scheme'].includes(docType)) {
    return 'official_procedural_guidance';
  }
  if (authLevel === 'official_government_explanatory' || authLevel === 'administrative_guidance') {
    return 'departmental_explanation';
  }
  if (authLevel === 'authoritative_institutional' || authLevel === 'framework_and_civil') {
    return 'institutional_guidance';
  }
  return 'secondary_commentary';
}

export function reasonOverEvidence({
  candidate = null,
  structuredEvidence = [],
  retrievedSources = [],
  jurisdictionEval = null,
  contradictionReport = null,
} = {}) {
  const sourceIndex = new Map();
  for (const s of retrievedSources) {
    sourceIndex.set(s.id, {
      ...s,
      id: s.id,
      document_version: String(s.source_version || s.document_version || '1.0'),
      active_status: s.amendment_status || s.active_status || 'in_force',
      verification_status: s.review_status || s.verification_status || 'verified',
    });
  }
  for (const e of structuredEvidence) {
    if (!sourceIndex.has(e.source_id)) {
      sourceIndex.set(e.source_id, {
        id: e.source_id,
        title: e.document_title,
        doc_type: 'portal_guide',
        effective_date: e.effective_date,
        document_version: e.document_version,
        active_status: 'active',
        verification_status: e.verification_status,
      });
    }
  }

  const jurisById = new Map(
    (jurisdictionEval?.document_applicability || []).map((d) => [d.source_id || d.document_id, d])
  );

  const claimEvidenceMap = [];
  const rejectedClaims = [];
  const missingEvidenceAreas = [];

  const inspectClaims = (items = [], sectionName, textExtractor) => {
    items.forEach((item, idx) => {
      const claimText = String(textExtractor(item) || '').slice(0, 220);
      const rawIds = Array.isArray(item.source_ids) ? item.source_ids : [];

      const validIds = [];
      const rejectedIds = [];
      for (const id of rawIds) {
        const src = sourceIndex.get(id);
        const jurisInfo = jurisById.get(id);
        if (!src) {
          rejectedIds.push({ id, reason: 'Citation not found in retrieved evidence set.' });
          continue;
        }
        const status = String(src.active_status || 'in_force').toLowerCase();
        if (status === 'repealed' || status === 'superseded') {
          rejectedIds.push({ id, reason: `Source is ${status} and not legally applicable as current law.` });
          continue;
        }
        if (jurisInfo && jurisInfo.applicability_status === 'state_specific_inapplicable') {
          rejectedIds.push({ id, reason: jurisInfo.reason });
          continue;
        }
        validIds.push(id);
      }

      if (rejectedIds.length > 0) {
        rejectedClaims.push({
          claim_location: `${sectionName}[${idx}]`,
          claim_text: claimText,
          rejected_citations: rejectedIds,
        });
      }

      if (rawIds.length > 0 && validIds.length === 0) {
        missingEvidenceAreas.push(`${sectionName}[${idx}]: "${claimText}" lacks valid supporting evidence.`);
      }

      const primarySrc = validIds[0] ? sourceIndex.get(validIds[0]) : null;
      const evIds = structuredEvidence
        .filter((e) => validIds.includes(e.source_id) || validIds.includes(e.document_id))
        .map((e) => e.evidence_id);

      claimEvidenceMap.push({
        claim_location: `${sectionName}[${idx}]`,
        claim_text: claimText,
        supporting_source_ids: validIds,
        supporting_evidence_ids: evIds,
        binding_tier: primarySrc ? classifySourceBindingTier(primarySrc) : 'secondary_commentary',
        effective_date: primarySrc?.effective_date || null,
        document_version: primarySrc?.document_version || '1.0',
        legally_applicable: validIds.length > 0,
      });
    });
  };

  if (candidate) {
    inspectClaims(candidate.detected_issues || [], 'detected_issues', (x) => `${x.title}: ${x.summary}`);
    inspectClaims(candidate.rights_and_options || [], 'rights_and_options', (x) => `${x.title}: ${x.plain_explanation}`);
    inspectClaims(candidate.workflow_steps || [], 'workflow_steps', (x) => `Step ${x.step} ${x.title}: ${x.action}`);
  }

  const supersededOrOutdatedWarnings = [];
  const conflictingSources = [];

  for (const c of contradictionReport?.contradictions || []) {
    if (c.type === 'conflicting_documents') {
      conflictingSources.push(c);
    } else if (['superseded_document', 'historical_vs_current', 'potentially_outdated', 'draft_vs_final'].includes(c.type)) {
      supersededOrOutdatedWarnings.push(c);
    }
  }

  if (retrievedSources.length === 0 && structuredEvidence.length === 0) {
    missingEvidenceAreas.push('No verified or applicable official sources were retrieved for this query.');
  }

  const applicableSourcesSummary = Array.from(sourceIndex.values()).map((src) => {
    const jInfo = jurisById.get(src.id);
    const activeStatus = String(src.active_status || 'in_force').toLowerCase();
    const isApplicable =
      activeStatus !== 'repealed' &&
      activeStatus !== 'superseded' &&
      (!jInfo || jInfo.legally_applicable);
    return {
      source_id: src.id,
      title: src.title,
      binding_tier: classifySourceBindingTier(src),
      effective_date: src.effective_date || null,
      document_version: src.document_version || '1.0',
      active_status: activeStatus,
      verification_status: src.verification_status,
      legally_applicable: isApplicable,
    };
  });

  return {
    claim_evidence_map: claimEvidenceMap,
    rejected_claims: rejectedClaims,
    applicable_sources_summary: applicableSourcesSummary,
    superseded_or_outdated_warnings: supersededOrOutdatedWarnings,
    conflicting_sources: conflictingSources,
    missing_evidence_areas: missingEvidenceAreas,
    has_unsupported_claims: rejectedClaims.length > 0 || missingEvidenceAreas.length > 0,
  };
}
