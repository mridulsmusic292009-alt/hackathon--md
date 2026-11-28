import { z } from 'zod';

const BANNED_GUARANTEE_PATTERNS = [
  /\b(100%|guaranteed|definitely will|assured refund|guaranteed fir|guaranteed win|will surely win|you will win)\b/i,
  /\b(pakka milega|100% milega|garanti hai|fir pakka hogi)\b/i,
  /\b(i am your lawyer|as your advocate|legal representation provided)\b/i,
];

const WorkflowStepSchema = z.object({
  step: z.number().int().positive(),
  title: z.string().min(1),
  action: z.string().min(1),
  where: z.string().min(1),
  what_to_say: z.string().min(1),
  documents_or_info: z.array(z.string()).default([]),
  what_happens_next: z.string().min(1),
  if_it_does_not_work: z.string().default(''),
  source_ids: z.array(z.string()).default([]),
});

const DetectedIssueSchema = z.object({
  domain: z.string().min(1),
  sub_issue: z.string().optional(),
  title: z.string().min(1),
  summary: z.string().min(1),
  recommended_route: z.string().default(''),
  source_ids: z.array(z.string()).default([]),
});

const GuidanceResponseSchema = z.object({
  status: z.enum(['guidance_ready', 'unverified_jurisdiction', 'insufficient_sources']),
  mode: z.enum(['gemini_live', 'local_fallback']),
  response_mode: z.enum(['simple', 'detailed', 'quick_action']).optional().default('detailed'),
  language: z.enum(['hi', 'hinglish', 'en']),
  follow_up_mode: z.string().optional(),
  pii_redacted: z.boolean().default(false),
  problem_summary: z.string().min(1),
  detected_issues: z.array(DetectedIssueSchema).optional().default([]),
  urgency: z.enum(['normal', 'urgent']),
  safety_strip: z
    .object({
      message: z.string(),
      contacts: z.array(z.any()),
    })
    .nullable()
    .optional(),
  safety_alert: z
    .object({
      alert_type: z.string(),
      message: z.string(),
      contacts: z.array(z.any()),
    })
    .nullable()
    .optional(),
  jurisdiction: z.object({
    level: z.enum(['central', 'state', 'district', 'both', 'unknown']),
    state: z.string().nullable(),
    district: z.string().nullable(),
    verified: z.boolean(),
    note: z.string().optional(),
  }),
  what_this_means: z.string().min(1),
  rights_and_options: z.array(
    z.object({
      title: z.string().min(1),
      plain_explanation: z.string().min(1),
      source_ids: z.array(z.string()).default([]),
    })
  ),
  recommended_route: z.object({
    route_type: z.string().min(1),
    label: z.string().min(1),
    distinction_note: z.string().optional(),
  }),
  what_to_do_first: z.string().min(1),
  workflow_steps: z.array(WorkflowStepSchema),
  contacts: z.array(z.any()).default([]),
  draft_capability: z.object({
    available: z.boolean(),
    draft_types: z.array(z.string()).default([]),
  }),
  human_referral: z.object({
    recommended: z.boolean(),
    reason: z.string(),
  }),
  uncertainty_notes: z.array(z.string()).optional().default([]),
  verification_summary: z.any().optional(),
  document_checklist: z.array(z.any()).optional().default([]),
  sources: z.array(z.any()).default([]),
  limitations: z.array(z.string()).default([]),
  retrieved_passages: z.array(z.any()).optional(),
  discovered_sources: z.array(z.any()).optional(),
  superseded_notices: z.array(z.any()).optional(),
  conflict_warnings: z.array(z.any()).optional(),
  retrieval_metadata: z.any().optional(),
  query_understanding: z.any().optional(),
  orchestration_decision: z.any().optional(),
  evidence_references: z.array(z.any()).optional(),
  structured_evidence: z.array(z.any()).optional(),
  retrieval_plan: z.any().optional(),
  contradiction_report: z.any().optional(),
  external_research_report: z.any().optional(),
  sanitization_warnings: z.array(z.any()).optional(),
  situation_analysis: z.any().optional(),
  jurisdiction_applicability: z.any().optional(),
  evidence_reasoning: z.any().optional(),
  decision_plan: z.any().optional(),
  clarification_plan: z.any().optional(),
  reliability_assessment: z.any().optional(),
});

const MANDATORY_LIMITATION_HI =
  'हक़ (Haq) केवल एक नागरिक सूचना और मार्गदर्शन सहायक है — यह वकील, पुलिस या न्यायालय नहीं है। यह किसी कानूनी परिणाम, FIR, रिफंड, नौकरी या पेंशन स्वीकृति की गारंटी नहीं दे सकता। गंभीर या जटिल मामलों में योग्य वकील या मुफ्त कानूनी सहायता (DLSA / 15100) से सलाह लें।';

const MANDATORY_LIMITATION_EN =
  'Haq is a citizen information and procedural navigation assistant — not a lawyer, police authority, or court. It cannot guarantee any legal outcome, FIR registration, refund, reinstatement, or benefit release. Consult a qualified advocate or free legal aid (DLSA / 15100) for case-specific legal advice.';

function formatSourceSummary(src) {
  return {
    id: src.id,
    title: src.title,
    act_or_notification_no: src.act_or_notification_no || null,
    section_or_page: src.section_ref,
    issuing_authority: src.issuing_authority,
    jurisdiction: src.jurisdiction_code,
    effective_date: src.effective_date,
    amendment_status: src.amendment_status,
    last_verified_at: src.last_verified_at,
    official_url: src.official_url,
  };
}

export function validateAndGroundGuidance(candidate, retrievedSources) {
  const parsed = GuidanceResponseSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      response: null,
    };
  }

  const data = structuredClone(parsed.data);
  // Only verified, active/in_force/amended sources may appear in verified source_ids & sources[]
  const verifiedRetrieved = retrievedSources.filter(
    (s) =>
      (!s.verification_status || s.verification_status === 'verified') &&
      s.amendment_status !== 'repealed' &&
      s.amendment_status !== 'superseded'
  );
  const retrievedMap = new Map(verifiedRetrieved.map((s) => [s.id, s]));
  const warnings = [];
  const usedSourceIds = new Set();

  const filterValidSourceIds = (ids, contextLabel) =>
    (ids || []).filter((id) => {
      if (retrievedMap.has(id)) {
        usedSourceIds.add(id);
        return true;
      }
      warnings.push(`Removed unverified source_id "${id}" from ${contextLabel}`);
      return false;
    });

  data.detected_issues = (data.detected_issues || []).map((issue, idx) => ({
    ...issue,
    source_ids: filterValidSourceIds(issue.source_ids, `detected_issues[${idx}]`),
  }));

  data.rights_and_options = data.rights_and_options.map((opt) => ({
    ...opt,
    source_ids: filterValidSourceIds(opt.source_ids, 'rights_and_options'),
  }));

  data.workflow_steps = data.workflow_steps.map((step) => ({
    ...step,
    source_ids: filterValidSourceIds(step.source_ids, `workflow step ${step.step}`),
  }));

  if (usedSourceIds.size === 0 && retrievedSources.length > 0 && data.status === 'guidance_ready') {
    for (const src of retrievedSources.slice(0, 3)) {
      usedSourceIds.add(src.id);
    }
  }
  data.sources = Array.from(usedSourceIds).map((id) => formatSourceSummary(retrievedMap.get(id)));

  // Check jurisdiction consistency (prevent recommending Central RTI Online for UP state route)
  if (data.jurisdiction.state === 'uttar_pradesh' && data.jurisdiction.level === 'state') {
    const serializedSteps = JSON.stringify(data.workflow_steps);
    if (serializedSteps.includes('rtionline.gov.in') && !serializedSteps.includes('rtionline.up.gov.in')) {
      warnings.push('Flagged Central RTI portal reference inside UP state workflow');
      data.limitations.push(
        data.language === 'en'
          ? 'Note: For Uttar Pradesh State Government offices, use rtionline.up.gov.in rather than the Central rtionline.gov.in portal.'
          : 'नोट: उत्तर प्रदेश राज्य सरकार के विभागों के लिए rtionline.up.gov.in का उपयोग करें, केंद्र के rtionline.gov.in का नहीं।'
      );
    }
  }

  // Scan for banned outcome guarantees or lawyer impersonation
  const textBlob = [
    data.what_this_means,
    data.what_to_do_first,
    ...data.rights_and_options.map((r) => r.plain_explanation),
    ...data.workflow_steps.map((s) => `${s.action} ${s.what_happens_next}`),
  ].join(' ');

  for (const banned of BANNED_GUARANTEE_PATTERNS) {
    if (banned.test(textBlob)) {
      warnings.push(`Detected restricted guarantee/impersonation phrase matching ${banned.source}`);
      data.what_this_means = data.what_this_means.replace(banned, 'may be considered under applicable rules');
      data.workflow_steps = data.workflow_steps.map((s) => ({
        ...s,
        what_happens_next: s.what_happens_next.replace(banned, 'depends on official verification and rules'),
      }));
    }
  }

  const mandatoryNote = data.language === 'en' ? MANDATORY_LIMITATION_EN : MANDATORY_LIMITATION_HI;
  if (!data.limitations.some((l) => l.includes('Haq') || l.includes('हक़'))) {
    data.limitations.unshift(mandatoryNote);
  }

  return {
    ok: true,
    warnings,
    response: data,
  };
}
