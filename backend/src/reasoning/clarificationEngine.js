const SENSITIVE_CREDENTIAL_REGEX =
  /\b(aadhaar\s*number|aadhar\s*number|pan\s*number|bank\s*account\s*number|account\s*no|ifsc|cvv|atm\s*pin|debit\s*pin|password|otp|one[\s-]time[\s-]password)\b|आधार नंबर|बैंक खाता नंबर|पैन नंबर|पासवर्ड|ओटीपी/i;

export function containsSensitiveCredentialRequest(text) {
  return SENSITIVE_CREDENTIAL_REGEX.test(String(text || ''));
}

export function generateTargetedClarifications({
  situation = null,
  jurisdictionEval = null,
  evidenceReasoning = null,
  sessionContext = [],
  message = '',
  language = 'en',
} = {}) {
  const isHi = language === 'hi' || language === 'hinglish';
  const combinedHistory = [
    ...(sessionContext || []).map((t) => t.text || ''),
    message || '',
  ].join('\n');

  // Re-evaluate multi-turn stateless context: if user already supplied state or authority type, don't ask again
  const hasStateInContext =
    Boolean(jurisdictionEval?.state) ||
    /\b(uttar pradesh|lucknow|maharashtra|bihar|delhi|karnataka|tamil nadu|gujarat|rajasthan|central government|epfo|another state)\b|उत्तर प्रदेश|लखनऊ|केंद्र सरकार/i.test(
      combinedHistory
    );

  const missingFacts = jurisdictionEval?.material_missing_facts || [];
  const questions = [];

  if (missingFacts.includes('central_vs_state_authority') && !hasStateInContext) {
    questions.push({
      id: 'pension_authority_type',
      question: isHi
        ? 'यह पेंशन राज्य सरकार (जैसे यूपी SSPY) की है या केंद्र सरकार / EPFO की?'
        : 'Is this pension administered by a State Government or Central Government / EPFO?',
      why_needed: isHi
        ? 'राज्य और केंद्र की पेंशन के शिकायत पोर्टल और नियम अलग होते हैं।'
        : 'Central pensions use CPGRAMS/EPFO while State pensions use separate state social welfare portals.',
      material_impact: 'portal_and_authority_routing',
      quick_options: isHi
        ? ['उत्तर प्रदेश सरकार पेंशन', 'केंद्र सरकार / EPFO पेंशन', 'अन्य राज्य']
        : ['Uttar Pradesh State Pension', 'Central Government / EPFO Pension', 'Another State'],
      requests_sensitive_credentials: false,
    });
  } else if (missingFacts.includes('state_or_ut') && !hasStateInContext) {
    questions.push({
      id: 'clarify_state_or_ut',
      question: isHi
        ? 'आप किस राज्य या केंद्र शासित प्रदेश से संबंधित हैं?'
        : 'Which Indian State or Union Territory does this issue relate to?',
      why_needed: isHi
        ? 'राज्य-स्तरीय कानून, पोर्टल और स्थानीय प्रशासन हर राज्य में अलग हो सकते हैं।'
        : 'State laws, local departments, and service portals differ across Indian states.',
      material_impact: 'jurisdiction_applicability',
      quick_options: isHi
        ? ['उत्तर प्रदेश (लखनऊ)', 'केंद्र सरकार विषय', 'अन्य राज्य']
        : ['Uttar Pradesh (Lucknow)', 'Central Government Matter', 'Other State'],
      requests_sensitive_credentials: false,
    });
  }

  if (
    questions.length < 2 &&
    missingFacts.includes('scheme_eligibility_details') &&
    (evidenceReasoning?.applicable_sources_summary || []).length === 0 &&
    !/\b(income|age|caste|category|student|widow|senior)\b|आय|उम्र|छात्र/i.test(combinedHistory)
  ) {
    questions.push({
      id: 'clarify_eligibility_context',
      question: isHi
        ? 'क्या यह योजना आयु, आय वर्ग, या छात्र/पेंशन श्रेणी से जुड़ी है (बिना आधार या खाता नंबर लिखे बताएं)?'
        : 'Which general eligibility category applies (e.g., student, senior citizen, widow, income category — do NOT share Aadhaar or bank numbers)?',
      why_needed: isHi
        ? 'पात्रता शर्तें और संबंधित विभाग श्रेणी के आधार पर तय होते हैं।'
        : 'Eligibility conditions and issuing departments depend on the scheme category.',
      material_impact: 'scheme_eligibility_matching',
      quick_options: [],
      requests_sensitive_credentials: false,
    });
  }

  const safeQuestions = questions
    .filter((q) => !containsSensitiveCredentialRequest(q.question))
    .slice(0, 2);

  return {
    needs_clarification: safeQuestions.length > 0,
    can_proceed_with_partial_info: true,
    questions: safeQuestions,
  };
}
