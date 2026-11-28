export function buildReliableDecision({
  situation,
  jurisdictionEval,
  evidenceReasoning,
  guidanceCandidate = null,
  verifiedContacts = [],
  documentChecklist = [],
  language = 'en',
} = {}) {
  const isHi = language === 'hi' || language === 'hinglish';

  const namedAuthorities = [];
  for (const c of verifiedContacts.slice(0, 6)) {
    const label = isHi ? c.service_name_hi || c.service_name_en : c.service_name_en;
    const access = [c.phone_number ? `Tel: ${c.phone_number}` : null, c.address_or_access].filter(Boolean).join(' — ');
    namedAuthorities.push({
      name: label,
      jurisdiction_code: c.jurisdiction_code,
      category: c.category,
      access,
      official_url: c.official_source_url,
    });
  }
  for (const auth of situation?.responsible_authorities || []) {
    if (!namedAuthorities.some((n) => n.name.toLowerCase().includes(String(auth).toLowerCase()))) {
      namedAuthorities.push({
        name: auth,
        jurisdiction_code: jurisdictionEval?.target_jurisdiction_codes?.[0] || 'IN-CENTRAL',
        category: 'identified_authority',
        access: 'Verify current local office/portal from official directory',
        official_url: null,
      });
    }
  }

  const verifiedInfoApplicable = (evidenceReasoning?.applicable_sources_summary || [])
    .filter((s) => s.legally_applicable && s.verification_status === 'verified')
    .map((s) => ({
      source_id: s.source_id,
      title: s.title,
      binding_tier: s.binding_tier,
      effective_date: s.effective_date,
      document_version: s.document_version,
    }));

  const availableOptions = (guidanceCandidate?.rights_and_options || []).map((opt) => ({
    title: opt.title,
    explanation: opt.plain_explanation,
    supporting_source_ids: opt.source_ids || [],
  }));

  const orderedNextSteps = (guidanceCandidate?.workflow_steps || []).map((s) => ({
    step: s.step,
    title: s.title,
    action: s.action,
    authority_or_portal: s.where,
    if_blocked: s.if_it_does_not_work || '',
    supporting_source_ids: s.source_ids || [],
  }));

  const requiredDocs =
    documentChecklist.length > 0
      ? documentChecklist.map((d) => ({
          label: d.label,
          requirement_level: d.requirement_level,
          where_to_get: d.where_to_get,
        }))
      : (guidanceCandidate?.workflow_steps || [])
          .flatMap((s) => s.documents_or_info || [])
          .slice(0, 8)
          .map((label) => ({
            label,
            requirement_level: 'commonly_useful',
            where_to_get: 'Relevant applicant records',
          }));

  const humanChannels = verifiedContacts
    .filter((c) => c.is_emergency || c.category === 'legal_aid')
    .slice(0, 4)
    .map((c) => `${isHi ? c.service_name_hi : c.service_name_en}${c.phone_number ? ` (${c.phone_number})` : ''}`);

  return {
    what_it_means:
      guidanceCandidate?.what_this_means ||
      (verifiedInfoApplicable.length > 0
        ? situation?.what_happened
        : isHi
          ? 'सीमित सत्यापित जानकारी मिली है; कोई भी नियम या कदम अपने स्थानीय विभाग या DLSA (15100) से सत्यापित करें।'
          : 'Only limited verified information matched; confirm exact rules with the relevant public authority or DLSA (15100).'),
    verified_information_applicable: verifiedInfoApplicable,
    available_options: availableOptions,
    relevant_authorities: namedAuthorities.slice(0, 8),
    ordered_next_steps: orderedNextSteps,
    required_documents_and_info: requiredDocs,
    human_assistance: {
      recommended:
        Boolean(guidanceCandidate?.human_referral?.recommended) ||
        situation?.urgency !== 'normal' ||
        !jurisdictionEval?.jurisdiction_verified ||
        verifiedInfoApplicable.length === 0,
      urgency: situation?.urgency || 'normal',
      reason:
        guidanceCandidate?.human_referral?.reason ||
        (verifiedInfoApplicable.length === 0
          ? 'No fully verified local authority source matched; consult DLSA (15100) or the relevant office.'
          : 'Human assistance or legal aid is available if portals fail to resolve the dispute.'),
      verified_channels: humanChannels.length > 0 ? humanChannels : ['NALSA / DLSA Free Legal Aid (15100)', 'Tele-Law (CSC)'],
    },
    remaining_uncertainties: Array.from(
      new Set([
        ...(guidanceCandidate?.uncertainty_notes || []),
        ...(situation?.needs_verification || []),
        ...(evidenceReasoning?.missing_evidence_areas || []),
      ])
    ),
  };
}
