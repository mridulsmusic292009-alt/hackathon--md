import { getUniversalRegistryEntries } from '../knowledge/registry.js';
import { createHybridRetriever } from '../retrieval/hybridSearch.js';
import { buildDocumentChecklist } from '../workflows/checklist.js';

export const ELIGIBILITY_OUTCOMES = [
  'potentially_eligible',
  'additional_information_required',
  'not_enough_evidence_to_determine',
  'apparently_not_eligible',
];

const schemeRetriever = createHybridRetriever();

function assessSchemeEligibility({ scheme, citizenProfile = {}, language = 'en' }) {
  const isHi = language === 'hi' || language === 'hinglish';
  const stateInput = String(citizenProfile.state || '').trim().toLowerCase();
  const category = String(citizenProfile.citizen_category || '').trim().toLowerCase();
  const textLower = `${scheme.source_name} ${scheme.content_en}`.toLowerCase();

  // Check explicit State restriction mismatch
  if (scheme.jurisdiction_code === 'IN-UP' && stateInput && !['uttar pradesh', 'uttar_pradesh', 'up', 'lucknow'].includes(stateInput)) {
    return {
      status: 'apparently_not_eligible',
      reason: isHi
        ? 'यह योजना केवल उत्तर प्रदेश निवासियों के लिए है; आपके बताए गए राज्य से मेल नहीं खाती।'
        : 'This scheme applies specifically to Uttar Pradesh residents and does not match the stated state.',
      missing_criteria: [],
      guarantees_approval: false,
    };
  }

  // Unverified non-UP state query checking scheme eligibility
  if (
    stateInput &&
    !['uttar pradesh', 'uttar_pradesh', 'up', 'lucknow', 'central', 'all'].includes(stateInput) &&
    scheme.jurisdiction_code !== 'IN-CENTRAL'
  ) {
    return {
      status: 'not_enough_evidence_to_determine',
      reason: isHi
        ? 'आपके राज्य की विशिष्ट योजना शर्तें अभी सत्यापित डेटाबेस में उपलब्ध नहीं हैं।'
        : 'Verified state-specific eligibility rules for your state are not available in Haq yet.',
      missing_criteria: ['verified_state_scheme_rules'],
      guarantees_approval: false,
    };
  }

  const missingCriteria = [];
  if (/\b(old age|widow|divyang|pension|scholarship|student|bpl|income)\b/i.test(textLower)) {
    if (!category && !citizenProfile.age && !citizenProfile.income_category) {
      missingCriteria.push('age_or_social_category_or_income');
    }
  }
  if (!stateInput && scheme.jurisdiction_code !== 'IN-CENTRAL') {
    missingCriteria.push('state_of_residence');
  }

  if (missingCriteria.length > 0) {
    return {
      status: 'additional_information_required',
      reason: isHi
        ? 'संभावित पात्रता की जांच के लिए आयु, आय वर्ग या निवास राज्य की जानकारी आवश्यक है।'
        : 'State of residence, age, or income/category details are needed before assessing tentative eligibility.',
      missing_criteria: missingCriteria,
      guarantees_approval: false,
    };
  }

  if (scheme.verification_status !== 'verified') {
    return {
      status: 'not_enough_evidence_to_determine',
      reason: isHi
        ? 'इस योजना का विवरण अभी कानूनी रूप से सत्यापित नहीं है; आधिकारिक पोर्टल पर जांचें।'
        : 'Retrieved scheme details are not yet verified; confirm eligibility criteria directly on the official portal.',
      missing_criteria: ['official_verification'],
      guarantees_approval: false,
    };
  }

  return {
    status: 'potentially_eligible',
    reason: isHi
      ? 'उपलब्ध आधिकारिक शर्तों के अनुसार आप संभावित रूप से पात्र हो सकते हैं, परंतु अंतिम निर्णय संबंधित विभाग की जांच पर निर्भर करेगा।'
      : 'Based on available verified criteria you may be potentially eligible; final sanction depends on department verification (no guarantee).',
    missing_criteria: [],
    guarantees_approval: false,
  };
}

export function discoverAndAssessSchemes({
  query = '',
  jurisdictionCodes = ['IN-CENTRAL', 'IN-UP'],
  citizenProfile = {},
  language = 'en',
  limit = 6,
} = {}) {
  const allSchemes = getUniversalRegistryEntries({
    includeHistorical: false,
    includeUnverified: false,
  }).filter(
    (s) =>
      s.doc_type === 'scheme' ||
      (s.subjects || []).some((sub) => ['schemes_benefits', 'education', 'health_welfare', 'pension'].includes(sub))
  );

  const searchRes = query
    ? schemeRetriever.search({
        query,
        filters: {
          jurisdiction_codes: jurisdictionCodes,
          strict_jurisdiction: false,
        },
        corpus: allSchemes.map((s) => ({ ...s, id: s.source_id, title: s.source_name })),
        pageSize: limit,
      })
    : {
        items: allSchemes.slice(0, limit).map((s) => ({
          document: { ...s, id: s.source_id, title: s.source_name },
        })),
      };

  const schemes = searchRes.items.map(({ document: s }) => {
    const subIssues = s.source_id.includes('SSPY') || /pension/i.test(s.source_name)
      ? ['pension_stopped']
      : /scholarship/i.test(s.source_name)
        ? ['scholarship_delay']
        : [];
    const docs = buildDocumentChecklist({
      domains: [s.domain_tag || 'schemes_benefits'],
      subIssues,
      language,
    }).map((d) => d.label);

    return {
      scheme_id: s.source_id,
      official_scheme_name: s.source_name,
      issuing_department: s.issuing_authority,
      jurisdiction: s.jurisdiction_code,
      eligibility_criteria: s.content_en,
      required_documents: docs.slice(0, 6),
      application_process: language === 'hi'
        ? `आधिकारिक पोर्टल ${s.official_url} पर जांच और आवेदन प्रक्रिया देखें।`
        : `Verify forms, current status, and application steps directly at ${s.official_url}.`,
      benefits: s.section_ref || 'Official government scheme / welfare assistance benefits per department rules',
      important_dates: s.effective_date ? `Effective / verified from ${s.effective_date}` : 'Check official portal for current cycle dates',
      official_application_url: s.official_url,
      source_id: s.source_id,
      verification_status: s.verification_status,
      eligibility_assessment: assessSchemeEligibility({ scheme: s, citizenProfile, language }),
    };
  });

  if (schemes.length === 0) {
    return {
      total: 0,
      schemes: [],
      overall_outcome: 'not_enough_evidence_to_determine',
      notice:
        language === 'hi'
          ? 'पर्याप्त सत्यापित योजना प्रमाण नहीं मिला; myscheme.gov.in या जिला कार्यालय से जांचें।'
          : 'Not enough verified scheme evidence found for this query; check myscheme.gov.in or local district offices.',
    };
  }

  return {
    total: schemes.length,
    schemes,
    overall_outcome: schemes[0].eligibility_assessment.status,
    guarantees_approval: false,
  };
}
