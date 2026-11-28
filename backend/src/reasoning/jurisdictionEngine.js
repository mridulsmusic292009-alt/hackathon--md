export const AUTHORITY_TIERS = [
  'central_government',
  'state_government',
  'district_administration',
  'municipal_authority',
  'panchayat',
  'court_tribunal',
  'police',
  'public_authority',
  'other_institution',
];

function classifyAuthorityTierFromTextAndLevel(text, govLevel, localTier) {
  const tiers = new Set();
  const t = String(text || '').toLowerCase();

  if (localTier === 'municipal' || /\b(municipal|nagar nigam|nagar palika|birth certificate|death certificate)\b|नगर निगम/i.test(t)) {
    tiers.add('municipal_authority');
  }
  if (localTier === 'panchayat' || /\b(panchayat|gram sabha|sarpanch|bdo)\b|पंचायत/i.test(t)) {
    tiers.add('panchayat');
  }
  if (/\b(police|fir|thana|sp|cyber|112|1930)\b|पुलिस|थाना/i.test(t)) {
    tiers.add('police');
  }
  if (localTier === 'court_tribunal' || /\b(court|tribunal|commission|rera|lok adalat|magistrate|sdm)\b|अदालत|न्यायालय/i.test(t)) {
    tiers.add('court_tribunal');
  }
  if (govLevel === 'central' || govLevel === 'both') tiers.add('central_government');
  if (govLevel === 'state' || govLevel === 'ut' || govLevel === 'both') tiers.add('state_government');
  if (govLevel === 'district' || localTier === 'district' || /\b(district|collector|dm|tehsil|dlsa)\b|जिला|तहसील/i.test(t)) {
    tiers.add('district_administration');
  }
  if (tiers.size === 0) tiers.add('public_authority');
  return Array.from(tiers);
}

export function evaluateJurisdictionApplicability({
  situation,
  understanding = null,
  structuredEvidence = [],
  retrievedSources = [],
  message = '',
} = {}) {
  const j = situation?.applicable_jurisdiction || understanding?.applicable_jurisdiction || {
    level: 'unknown',
    state: null,
    district: null,
    verified: false,
    jurisdiction_codes: ['IN-CENTRAL'],
  };

  const targetCodes = new Set(j.jurisdiction_codes || ['IN-CENTRAL']);
  const authorityTiers = classifyAuthorityTierFromTextAndLevel(
    `${message} ${situation?.what_happened || ''} ${(situation?.responsible_authorities || []).join(' ')}`,
    j.level,
    understanding?.applicable_jurisdiction?.local_tier
  );

  // Merge unique items from structuredEvidence and retrievedSources
  const itemsById = new Map();
  for (const e of structuredEvidence) {
    itemsById.set(e.document_id || e.source_id, {
      document_id: e.document_id || e.source_id,
      source_id: e.source_id,
      title: e.document_title,
      jurisdiction_code: e.jurisdiction || 'IN-CENTRAL',
      verification_status: e.verification_status,
    });
  }
  for (const s of retrievedSources) {
    if (!itemsById.has(s.id)) {
      itemsById.set(s.id, {
        document_id: s.id,
        source_id: s.id,
        title: s.title,
        jurisdiction_code: s.jurisdiction_code || 'IN-CENTRAL',
        verification_status: s.review_status || s.verification_status || 'verified',
      });
    }
  }

  const documentApplicability = [];
  const inapplicableFilteredIds = [];

  for (const item of itemsById.values()) {
    const code = item.jurisdiction_code || 'IN-CENTRAL';
    let applicabilityStatus = 'directly_applicable';
    let legallyApplicable = true;
    let reason = 'Matches target jurisdiction directly.';

    if (code === 'IN-CENTRAL') {
      applicabilityStatus = targetCodes.has('IN-CENTRAL') ? 'central_applicable' : 'central_applicable';
      legallyApplicable = true;
      reason = 'Central legislation / national portal applies subject to any state-specific rules.';
    } else if (targetCodes.has(code) && j.verified) {
      applicabilityStatus = 'directly_applicable';
      legallyApplicable = true;
      reason = `Matches verified target jurisdiction ${code}.`;
    } else if (targetCodes.has(code) && !j.verified) {
      applicabilityStatus = 'unverified_local';
      legallyApplicable = false;
      reason = `State/local jurisdiction ${code} lacks full verified state rules; confirm on official state portal.`;
    } else {
      // Never treat another state's procedure (e.g. UP-only IN-UP) as applicable in Maharashtra or strictly Central queries!
      applicabilityStatus = 'state_specific_inapplicable';
      legallyApplicable = false;
      reason = `Jurisdiction-specific (${code}) and does NOT apply outside ${code}.`;
      inapplicableFilteredIds.push(item.document_id);
    }

    documentApplicability.push({
      document_id: item.document_id,
      source_id: item.source_id,
      title: item.title,
      jurisdiction_code: code,
      applicability_status: applicabilityStatus,
      legally_applicable: legallyApplicable,
      reason,
    });
  }

  // Only ask material clarifying facts when routing truly changes and state/eligibility isn't settled
  const materialMissingFacts = [];
  const rawText = `${message} ${situation?.what_happened || ''}`.toLowerCase();
  if (j.level === 'unknown' && !j.state) {
    const isPurelyCentral =
      /\b(epfo|income tax|gst|passport|railways|central government|rbi|cpgrams)\b/i.test(rawText);
    if (!isPurelyCentral) {
      materialMissingFacts.push('state_or_ut');
    }
  }
  if (/\b(pension)\b|पेंशन/i.test(rawText) && j.level === 'unknown') {
    materialMissingFacts.push('central_vs_state_authority');
  }
  if (/\b(scheme|yojana|scholarship)\b|योजना|छात्रवृत्ति/i.test(rawText) && !/\b(age|income|category|sc|st|obc|bpl|old age|widow|divyang)\b|उम्र|आय|विधवा|वृद्धा/i.test(rawText)) {
    materialMissingFacts.push('scheme_eligibility_details');
  }

  return {
    primary_jurisdiction_level: j.level || 'unknown',
    state: j.state ?? null,
    district: j.district ?? null,
    jurisdiction_verified: Boolean(j.verified),
    target_jurisdiction_codes: Array.from(targetCodes),
    applicable_authority_tiers: authorityTiers,
    document_applicability: documentApplicability,
    inapplicable_document_ids: inapplicableFilteredIds,
    material_missing_facts: Array.from(new Set(materialMissingFacts)),
  };
}
