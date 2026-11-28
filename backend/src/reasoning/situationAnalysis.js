import { z } from 'zod';

export const SituationAnalysisSchema = z.object({
  what_happened: z.string().min(1),
  who_is_involved: z.array(z.string()).default([]),
  citizen_goal: z.string().min(1),
  applicable_jurisdiction: z.object({
    level: z.string().min(1),
    state: z.string().nullable().default(null),
    district: z.string().nullable().default(null),
    verified: z.boolean(),
    jurisdiction_codes: z.array(z.string()).default(['IN-CENTRAL']),
  }),
  responsible_authorities: z.array(z.string()).default([]),
  missing_information: z.array(z.string()).default([]),
  urgency: z.enum(['normal', 'urgent', 'immediate']),
  connected_issues: z
    .array(
      z.object({
        id: z.string().min(1),
        subject: z.string().min(1),
        title: z.string().min(1),
        relationship_note: z.string().min(1),
      })
    )
    .default([]),
  available_evidence: z
    .array(
      z.object({
        document_id: z.string(),
        source_id: z.string(),
        title: z.string(),
        verification_status: z.string(),
      })
    )
    .default([]),
  needs_verification: z.array(z.string()).default([]),
  language: z.enum(['hi', 'hinglish', 'en']),
});

function inferResponsibleAuthorities(text, peopleAndInstitutions = []) {
  const authorities = new Set(peopleAndInstitutions);
  const t = String(text || '');
  if (/\b(salary|wages|employer|termination|fired|epf)\b|वेतन|नौकरी/i.test(t)) {
    authorities.add('Labour Commissioner / Labour Department');
  }
  if (/\b(police|fir|theft|assault|threat|cyber|1930|upi)\b|पुलिस|एफआईआर|साइबर/i.test(t)) {
    authorities.add('State Police / Cybercrime Cell (1930)');
  }
  if (/\b(bank|rbi|ombudsman|upi|unauthorized|cheque)\b|बैंक|आरबीआई/i.test(t)) {
    authorities.add('Concerned Bank & RBI Integrated Ombudsman');
  }
  if (/\b(pension|sspy|widow|old age|divyang|scholarship|ration)\b|पेंशन|छात्रवृत्ति|राशन/i.test(t)) {
    authorities.add('Social Welfare / Food & Civil Supplies / CPGRAMS');
  }
  if (/\b(property|land|mutation|khatauni|tehsil|sdm|registry|rent|landlord|tenant)\b|संपत्ति|ज़मीन|किराया|तहसील/i.test(t)) {
    authorities.add('Revenue / Tehsil / Sub-Registrar / Rent Authority');
  }
  if (/\b(consumer|refund|defective|ecommerce|rera|builder)\b|उपभोक्ता|बिल्डर/i.test(t)) {
    authorities.add('National Consumer Helpline (1915) / Consumer Commission (e-Jagriti) / RERA');
  }
  if (/\b(rti|pio|information)\b|आरटीआई/i.test(t)) {
    authorities.add('Public Information Officer (PIO) / Information Commission');
  }
  if (/\b(municipal|nagar nigam|panchayat|gram sabha|bdo|certificate)\b|नगर निगम|पंचायत|प्रमाण/i.test(t)) {
    authorities.add('Municipal Body / Gram Panchayat / e-District');
  }
  return Array.from(authorities);
}

export function analyzeCitizenSituation({
  message = '',
  understanding = null,
  safetyRisk = { level: 'normal' },
  structuredEvidence = [],
  retrievedSources = [],
  sessionContext = [],
} = {}) {
  const lang = understanding?.language || 'en';
  const j = understanding?.applicable_jurisdiction || {
    level: 'unknown',
    state: null,
    district: null,
    verified: false,
    jurisdiction_codes: ['IN-CENTRAL'],
  };

  const combinedText = [
    ...(sessionContext || []).map((t) => t.text || ''),
    message || understanding?.problem_description || '',
  ].join('\n');

  const rawIssues = understanding?.connected_issues || [];
  const hasMultipleIssues = rawIssues.length > 1;
  const connectedIssues = rawIssues.map((iss, idx) => ({
    id: iss.id || `ISSUE-${idx + 1}`,
    subject: iss.subject || 'open_ended',
    title: lang === 'en' ? iss.title_en || iss.subject : iss.title_hi || iss.title_en || iss.subject,
    relationship_note: hasMultipleIssues
      ? `Connected issue ${idx + 1} of ${rawIssues.length} in the citizen situation (${rawIssues.map((r) => r.subject).join(' + ')}).`
      : 'Primary issue identified in the citizen request.',
  }));

  const availableEvidence =
    structuredEvidence.length > 0
      ? structuredEvidence.map((e) => ({
          document_id: e.document_id,
          source_id: e.source_id,
          title: e.document_title,
          verification_status: e.verification_status,
        }))
      : retrievedSources.map((s) => ({
          document_id: s.id,
          source_id: s.id,
          title: s.title,
          verification_status: s.review_status || s.verification_status || 'verified',
        }));

  const needsVerification = [];
  if (!j.verified || j.level === 'unknown') {
    needsVerification.push('Applicable State/UT or local office jurisdiction requires confirmation.');
  }
  if (understanding?.required_knowledge_and_evidence?.needs_current_information) {
    needsVerification.push('Current/revised rates, notification dates, or live portal rules need verification.');
  }
  if (availableEvidence.some((e) => e.verification_status !== 'verified')) {
    needsVerification.push('Some retrieved or discovered sources are unverified/awaiting review.');
  }

  return SituationAnalysisSchema.parse({
    what_happened: String(understanding?.problem_description || message || 'Citizen assistance inquiry').slice(0, 800),
    who_is_involved: Array.from(
      new Set(['citizen', ...(understanding?.people_and_institutions || [])])
    ),
    citizen_goal: understanding?.user_intent || 'resolve_citizen_problem',
    applicable_jurisdiction: {
      level: j.level || 'unknown',
      state: j.state ?? null,
      district: j.district ?? null,
      verified: Boolean(j.verified),
      jurisdiction_codes: j.jurisdiction_codes || ['IN-CENTRAL'],
    },
    responsible_authorities: inferResponsibleAuthorities(combinedText, understanding?.people_and_institutions || []),
    missing_information: understanding?.missing_information || [],
    urgency: safetyRisk?.level === 'immediate' ? 'immediate' : safetyRisk?.level === 'urgent' ? 'urgent' : 'normal',
    connected_issues: connectedIssues,
    available_evidence: availableEvidence,
    needs_verification: needsVerification,
    language: lang,
  });
}
