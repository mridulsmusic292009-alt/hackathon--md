export const RELIABILITY_OUTCOMES = [
  'supported_by_official_information',
  'partially_verified',
  'more_information_required',
  'conflicting_information_found',
  'no_sufficiently_reliable_source_found',
];

const OUTCOME_LABELS = {
  supported_by_official_information: {
    en: 'Supported by official information',
    hi: 'आधिकारिक जानकारी द्वारा समर्थित',
    explanation_en: 'All key guidance points are grounded in current, verified official sources matching the applicable jurisdiction.',
    explanation_hi: 'मुख्य मार्गदर्शन लागू क्षेत्र के वर्तमान और सत्यापित आधिकारिक स्रोतों पर आधारित है।',
  },
  partially_verified: {
    en: 'Partially verified',
    hi: 'आंशिक रूप से सत्यापित',
    explanation_en: 'Some Central/general principles are verified, while state/local rules, recent updates, or retrieved records still require official confirmation.',
    explanation_hi: 'कुछ केंद्रीय या सामान्य नियम सत्यापित हैं, लेकिन राज्य/स्थानीय नियम या ताज़ा अपडेट आधिकारिक पोर्टल पर जांचना आवश्यक है।',
  },
  more_information_required: {
    en: 'More information required',
    hi: 'अतिरिक्त जानकारी आवश्यक है',
    explanation_en: 'Critical jurisdictional or factual details are missing; answer cannot be finalized without clarification.',
    explanation_hi: 'सही पोर्टल या नियम तय करने के लिए कुछ ज़रूरी जानकारी अभी उपलब्ध नहीं है।',
  },
  conflicting_information_found: {
    en: 'Conflicting information found',
    hi: 'परस्पर विरोधी या अस्पष्ट जानकारी मिली',
    explanation_en: 'Official documents or circulars contain conflicting versions or dates; both references are preserved for verification.',
    explanation_hi: 'आधिकारिक दस्तावेज़ों में संभावित विरोधाभास मिला है; दोनों संदर्भ सुरक्षित रखे गए हैं — कृपया आधिकारिक विभाग से पुष्टि करें।',
  },
  no_sufficiently_reliable_source_found: {
    en: 'No sufficiently reliable source found',
    hi: 'पर्याप्त विश्वसनीय स्रोत नहीं मिला',
    explanation_en: 'Haq could not find sufficient verified official evidence for this query and did not fabricate rules or citations.',
    explanation_hi: 'इस प्रश्न के लिए पर्याप्त सत्यापित सरकारी प्रमाण नहीं मिला; हक़ कोई अनुमानित कानून या स्रोत नहीं गढ़ता।',
  },
};

export function assessReliability({
  situation = null,
  jurisdictionEval = null,
  evidenceReasoning = null,
  contradictionReport = null,
  clarificationPlan = null,
  retrievalErrors = [],
  language = 'en',
} = {}) {
  const isHi = language === 'hi' || language === 'hinglish';
  const summary = evidenceReasoning?.applicable_sources_summary || [];
  const verifiedApplicable = summary.filter((s) => s.legally_applicable && s.verification_status === 'verified');
  const unverifiedRetrieved = summary.filter((s) => s.verification_status !== 'verified');
  const hasHighConflict =
    (evidenceReasoning?.conflicting_sources || []).length > 0 ||
    (contradictionReport?.contradictions || []).some((c) => c.type === 'conflicting_documents');
  const hasOutdatedOrSuperseded =
    (evidenceReasoning?.superseded_or_outdated_warnings || []).length > 0 ||
    (contradictionReport?.freshness_warnings || []).length > 0;
  const hasRetrievalFailures = Array.isArray(retrievalErrors) && retrievalErrors.length > 0;

  const factors = {
    source_authority: verifiedApplicable.length > 0 ? 'strong' : unverifiedRetrieved.length > 0 ? 'partial' : 'missing',
    evidence_relevance: verifiedApplicable.length > 0 ? 'strong' : summary.length > 0 ? 'partial' : 'missing',
    jurisdiction_match: jurisdictionEval?.jurisdiction_verified
      ? (jurisdictionEval.inapplicable_document_ids?.length ? 'partial' : 'strong')
      : 'weak',
    document_freshness: hasOutdatedOrSuperseded ? 'weak' : 'strong',
    legal_applicability: verifiedApplicable.length > 0 ? 'strong' : summary.some((s) => !s.legally_applicable) ? 'weak' : 'missing',
    contradictions: hasHighConflict ? 'conflicted' : 'clear',
    missing_information:
      clarificationPlan?.needs_clarification || (situation?.missing_information || []).length > 0 ? 'partial' : 'complete',
    retrieval_quality: hasRetrievalFailures ? 'degraded' : summary.length > 0 ? 'healthy' : 'empty',
  };

  let outcome = 'supported_by_official_information';
  if (hasHighConflict) {
    outcome = 'conflicting_information_found';
  } else if (summary.length === 0 && verifiedApplicable.length === 0) {
    outcome = 'no_sufficiently_reliable_source_found';
  } else if (clarificationPlan?.needs_clarification && (!jurisdictionEval?.jurisdiction_verified || verifiedApplicable.length === 0)) {
    outcome = 'more_information_required';
  } else if (
    verifiedApplicable.length === 0 ||
    !jurisdictionEval?.jurisdiction_verified ||
    hasOutdatedOrSuperseded ||
    hasRetrievalFailures ||
    evidenceReasoning?.has_unsupported_claims ||
    (situation?.needs_verification || []).length > 0
  ) {
    outcome = 'partially_verified';
  }

  const meta = OUTCOME_LABELS[outcome];
  return {
    outcome,
    label: isHi ? meta.hi : meta.en,
    explanation: isHi ? meta.explanation_hi : meta.explanation_en,
    factors,
    contains_percentage_scores: false,
  };
}

const IMPERSONATION_OR_GUARANTEE_REGEX =
  /\b(100%\s*win|guaranteed\s*(?:win|refund|fir)|i am your lawyer|as your advocate|your case will definitely win)\b/gi;

export function enforceSafetyAndRoleGuard({
  safetyRisk = { level: 'normal' },
  response,
  fallbackCandidate = null,
  emergencyContacts = [],
  language = 'en',
} = {}) {
  const out = structuredClone(response || {});
  const isHi = language === 'hi' || language === 'hinglish';

  // Preserve deterministic safety alerts & contacts — ordinary LLM reasoning must NEVER downgrade them
  if (safetyRisk && safetyRisk.level !== 'normal') {
    out.urgency = safetyRisk.level === 'immediate' ? 'urgent' : safetyRisk.level;
    if (!out.safety_strip && fallbackCandidate?.safety_strip) {
      out.safety_strip = fallbackCandidate.safety_strip;
    }
    if (!out.safety_alert && fallbackCandidate?.safety_alert) {
      out.safety_alert = fallbackCandidate.safety_alert;
    }
    if (!out.safety_strip && emergencyContacts.length > 0) {
      out.safety_strip = {
        message: isHi
          ? 'आपातकालीन सहायता: तुरंत 112 (पुलिस), 181 (महिला), 1098 (चाइल्डलाइन), 1930 (साइबर) या 14567 (एल्डर लाइन) पर संपर्क करें।'
          : 'Urgent help: Contact 112 (Emergency), 181 (Women), 1098 (Childline), 1930 (Cyber Fraud), or 14567 (Elder Line).',
        contacts: emergencyContacts.slice(0, 6),
      };
    }
    out.human_referral = {
      recommended: true,
      reason:
        out.human_referral?.reason ||
        'Safety or financial-fraud risk detected; verified helpline and human authority referral prioritized.',
    };
  }

  // Strip any guarantee / lawyer impersonation phrasing across top-level narrative
  if (typeof out.what_this_means === 'string') {
    out.what_this_means = out.what_this_means.replace(IMPERSONATION_OR_GUARANTEE_REGEX, 'subject to applicable legal rules');
  }
  if (typeof out.what_to_do_first === 'string') {
    out.what_to_do_first = out.what_to_do_first.replace(IMPERSONATION_OR_GUARANTEE_REGEX, 'follow verified official channels');
  }

  const mandatoryRoleNote = isHi
    ? 'हक़ केवल एक नागरिक सूचना और मार्गदर्शन सहायक है — यह वकील, पुलिस या न्यायालय नहीं है।'
    : 'Haq is a citizen information and procedural guidance platform — not a lawyer, police authority, or court.';

  out.limitations = Array.isArray(out.limitations) ? out.limitations : [];
  if (!out.limitations.some((l) => /lawyer|वकील|court|न्यायालय/i.test(l))) {
    out.limitations.unshift(mandatoryRoleNote);
  }

  return out;
}
