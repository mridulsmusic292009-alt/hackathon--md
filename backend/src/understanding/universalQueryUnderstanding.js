import {
  ORCHESTRATION_ACTIONS,
  QueryUnderstandingSchema,
} from '../knowledge/contracts.js';

const INSTITUTION_PATTERNS = [
  ['police', /\b(police|thana|sho|sp|dcp|cyber cell)\b|पुलिस|थाना/i],
  ['court_or_tribunal', /\b(court|magistrate|tribunal|consumer commission|lok adalat|rera|ecourts)\b|अदालत|न्यायालय|कोर्ट/i],
  ['legal_aid_nalsa_dlsa', /\b(nalsa|dlsa|slsa|tele-?law|15100)\b/i],
  ['employer', /\b(employer|company|boss|hr|factory|office|malik)\b|मालिक|कंपनी|नियोक्ता/i],
  ['landlord_or_tenant', /\b(landlord|tenant|makan malik|kirayedar)\b|मकान मालिक|किरायेदार/i],
  ['bank_or_nbfc', /\b(bank|rbi|nbfc|upi|branch manager|ombudsman)\b|बैंक|आरबीआई/i],
  ['tax_authority', /\b(income tax|cbd?t|gst|gstin|tax department)\b|आयकर/i],
  ['transport_rto', /\b(rto|parivahan|traffic police|echallan)\b|आरटीओ|परिवहन/i],
  ['passport_rpo', /\b(passport|rpo|mea)\b|पासपोर्ट/i],
  ['local_body_panchayat_municipal', /\b(gram panchayat|panchayat|bdo|pradhan|sarpanch|municipal|nagar nigam|nagar palika|tehsil|sdm|collector)\b|ग्राम पंचायत|नगर निगम|तहसील/i],
  ['welfare_or_pension_office', /\b(social welfare|samaj kalyan|sspy|epfo|esic|ration|fcs|uidai)\b|समाज कल्याण|राशन/i],
  ['education_institution', /\b(school|college|university|ugc|bsa|deo)\b|स्कूल|कॉलेज|विश्वविद्यालय/i],
  ['hospital_or_health', /\b(hospital|doctor|cmo|pmjay|ayushman)\b|अस्पताल|डॉक्टर/i],
  ['cooperative_or_society', /\b(cooperative|housing society|rwa|association)\b|सोसाइटी/i],
];

const CURRENT_INFO_REGEX =
  /\b(latest|current|today|revised|this year|new rate|interest rate|stamp duty rate|fee structure|current fee|updated circular|recent notification|2026|2027|deadline today|active scheme today)\b|ताज़ा|नया नियम|वर्तमान दर|ब्याज दर|नवीनतम/i;

function extractDatesAndCircumstances(text) {
  const raw = String(text || '');
  const matches = [
    ...(raw.match(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g) || []),
    ...(raw.match(/\b\d+\s*(?:days?|weeks?|months?|years?|din|hafte|mahine|saal|दिन|सप्ताह|महीने|साल)\b/gi) || []),
    ...(raw.match(/(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d+)?/gi) || []),
    ...(raw.match(/\b(?:since|from|before|after|1\s*july\s*2024|july\s*2024|today|yesterday|last month|last week)\b/gi) || []),
  ];
  return Array.from(new Set(matches.map((m) => m.trim())));
}

function extractPeopleAndInstitutions(text, llmFacts = []) {
  const raw = String(text || '');
  const found = [];
  for (const [label, re] of INSTITUTION_PATTERNS) {
    if (re.test(raw)) found.push(label);
  }
  for (const fact of llmFacts || []) {
    if (typeof fact === 'string' && fact.trim().length > 2 && found.length < 10) {
      if (/\b(office|dept|department|bank|police|court|employer|landlord|authority|ministry)\b/i.test(fact)) {
        found.push(fact.trim().slice(0, 80));
      }
    }
  }
  return Array.from(new Set(found));
}

function inferUserIntent({ text, followUpIntent, safetyRisk, queryProfile }) {
  if (safetyRisk?.level === 'immediate') return 'immediate_emergency_help';
  if (followUpIntent && followUpIntent !== 'new') return `follow_up_${followUpIntent}`;
  const t = String(text || '');
  if (/\b(understand|explain|meaning|difference between|what is|kya hota hai)\b|समझना|क्या अंतर|क्या है/i.test(t)) {
    return 'understand_law_or_document';
  }
  if (/\b(apply|register|how to file|how do i file|kaise karein|kaise banaye)\b|आवेदन|कैसे करें/i.test(t)) {
    return 'apply_or_file_procedure';
  }
  if (/\b(draft|application|letter|notice reply)\b|ड्राफ्ट|आवेदन पत्र/i.test(t)) {
    return 'prepare_draft_or_reply';
  }
  if (queryProfile?.requires_current_info || CURRENT_INFO_REGEX.test(t)) {
    return 'verify_current_rule_or_status';
  }
  return 'resolve_citizen_problem';
}

function inferMissingInformation({ text, jurisdiction, mergedIssues, queryProfile, llmMissingInfo }) {
  const missing = Array.isArray(llmMissingInfo) ? [...llmMissingInfo] : [];
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  if (words.length <= 3 && mergedIssues.length === 0 && (queryProfile?.subjects || []).length === 0) {
    missing.push('Brief factual description of what happened, which office/party is involved, and what outcome you need.');
  }
  if (jurisdiction?.level === 'unknown' && !jurisdiction?.state) {
    missing.push('State or Union Territory (and whether the authority is Central or State).');
  }
  return Array.from(new Set(missing));
}

function inferRequiredEvidenceTypes(text, subjects = []) {
  const types = new Set();
  const t = String(text || '');
  if (/\b(salary|wage|employer|termination|job)\b|वेतन|नौकरी/i.test(t)) types.add('employment_and_payment_records');
  if (/\b(bank|upi|fraud|cheque|loan|emi)\b|बैंक|चेक/i.test(t)) types.add('transaction_or_bank_records');
  if (/\b(land|property|rent|deposit|tenant|landlord|sale deed|mutation)\b|जमीन|किराया/i.test(t)) types.add('property_or_tenancy_records');
  if (/\b(notice|order|challan|certificate|application|rti|pension|scholarship)\b|नोटिस|प्रमाण|पेंशन/i.test(t)) types.add('official_reference_or_notice_copy');
  if (subjects.length === 0 && types.size === 0) types.add('written_timeline_and_acknowledgment');
  return Array.from(types);
}

function suggestNextAction({ mergedIssues, jurisdiction, needsCurrentInfo, safetyRisk, missingInfo, queryProfile }) {
  if (safetyRisk?.level === 'immediate') return 'refer_human_authority';
  if (mergedIssues.length === 1 && mergedIssues[0].sub_issue === 'pension_stopped' && jurisdiction?.level === 'unknown') {
    return 'ask_clarifying_question';
  }
  if (needsCurrentInfo) return 'request_external_research';
  if (missingInfo.length > 0 && mergedIssues.length === 0 && (queryProfile?.subjects || []).length === 0) {
    return 'return_limitation_notice';
  }
  if (mergedIssues.length > 1 || (queryProfile?.subjects || []).length > 1 || mergedIssues.length === 0) {
    return 'search_multiple_collections';
  }
  return 'search_existing_rag';
}

export function buildUniversalQueryUnderstanding({
  redactedText,
  originalText,
  language,
  followUpIntent = 'new',
  mergedIssues = [],
  jurisdiction,
  queryProfile = {},
  safetyRisk = { level: 'normal' },
  llmAnalysis = null,
}) {
  const raw = String(originalText || redactedText || '').trim();
  const needsCurrentInfo =
    CURRENT_INFO_REGEX.test(raw) ||
    Boolean(llmAnalysis?.needs_current_information);

  const peopleAndInstitutions = extractPeopleAndInstitutions(raw, llmAnalysis?.extracted_facts || []);
  const datesAndCircumstances = extractDatesAndCircumstances(raw);
  const missingInformation = inferMissingInformation({
    text: raw,
    jurisdiction,
    mergedIssues,
    queryProfile,
    llmMissingInfo: llmAnalysis?.missing_info || [],
  });

  const subjects = Array.from(
    new Set([
      ...(queryProfile?.subjects || []),
      ...mergedIssues.map((i) => i.domain).filter(Boolean),
      ...(Array.isArray(llmAnalysis?.subjects) ? llmAnalysis.subjects : []),
    ])
  );

  // Represent connected issues cleanly without forcing a fixed enum
  const connectedIssues = mergedIssues.map((iss, idx) => ({
    id: `ISSUE-${idx + 1}-${iss.sub_issue || iss.domain || 'open'}`,
    subject: iss.sub_issue || iss.domain || 'open_ended',
    domain_hint: iss.domain || null,
    sub_issue: iss.sub_issue || null,
    title_en: iss.title_en || iss.domain || 'Citizen Issue',
    title_hi: iss.title_hi || iss.title_en || 'नागरिक समस्या',
    summary_en: iss.summary_en || '',
    summary_hi: iss.summary_hi || '',
    drafts: Array.isArray(iss.drafts) ? iss.drafts : [],
  }));

  if (connectedIssues.length === 0 && subjects.length > 0) {
    for (let i = 0; i < subjects.length; i += 1) {
      const sub = subjects[i];
      connectedIssues.push({
        id: `ISSUE-${i + 1}-${sub}`,
        subject: sub,
        domain_hint: null,
        sub_issue: null,
        title_en: sub.replace(/_/g, ' '),
        title_hi: sub.replace(/_/g, ' '),
        summary_en: `Open-ended subject detected: ${sub}`,
        summary_hi: `पहचाना गया विषय: ${sub}`,
        drafts: [],
      });
    }
  }

  const relevantEntities = Array.from(
    new Set([
      ...(queryProfile?.entities || []),
      ...(Array.isArray(llmAnalysis?.extracted_facts) ? llmAnalysis.extracted_facts.slice(0, 6) : []),
    ])
  );

  const potentialUrgency =
    safetyRisk?.level === 'immediate'
      ? 'immediate'
      : safetyRisk?.level === 'urgent'
        ? 'urgent'
        : 'normal';

  const suggestedAction = suggestNextAction({
    mergedIssues,
    jurisdiction,
    needsCurrentInfo,
    safetyRisk,
    missingInfo: missingInformation,
    queryProfile,
  });

  const normalizedJurisdiction = {
    level: jurisdiction?.level || 'unknown',
    state: jurisdiction?.state ?? null,
    state_code: jurisdiction?.state_code ?? null,
    district: jurisdiction?.district ?? null,
    local_tier: queryProfile?.local_governance_tier || null,
    verified: Boolean(jurisdiction?.verified),
    jurisdiction_codes: Array.isArray(jurisdiction?.jurisdictionCodes) && jurisdiction.jurisdictionCodes.length > 0
      ? jurisdiction.jurisdictionCodes
      : ['IN-CENTRAL'],
    ...(jurisdiction?.note ? { note: jurisdiction.note } : {}),
  };

  const candidate = {
    user_intent: inferUserIntent({ text: raw, followUpIntent, safetyRisk, queryProfile }),
    problem_description: String(redactedText || raw).slice(0, 1200) || 'Citizen assistance query',
    language: language === 'hi' || language === 'hinglish' || language === 'en' ? language : 'en',
    script_language: queryProfile?.script_language || language || 'en',
    relevant_entities: relevantEntities,
    people_and_institutions: peopleAndInstitutions,
    dates_and_circumstances: datesAndCircumstances,
    applicable_jurisdiction: normalizedJurisdiction,
    missing_information: missingInformation,
    connected_issues: connectedIssues,
    potential_urgency: potentialUrgency,
    required_knowledge_and_evidence: {
      subjects,
      evidence_types: inferRequiredEvidenceTypes(raw, subjects),
      needs_current_information: needsCurrentInfo,
      current_info_reason: needsCurrentInfo
        ? 'Query asks for current/latest rates, circulars, deadlines, or updated rules that require external verification.'
        : null,
    },
    suggested_next_action: ORCHESTRATION_ACTIONS.includes(suggestedAction) ? suggestedAction : 'search_existing_rag',
    follow_up_intent: followUpIntent || 'new',
    used_llm_analysis: Boolean(llmAnalysis),
  };

  return QueryUnderstandingSchema.parse(candidate);
}
