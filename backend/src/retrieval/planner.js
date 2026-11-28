import { MetadataFilterSchema, RetrievalPlanSchema, validateRetrievalPlanner } from './contracts.js';

const MULTI_AUTHORITY_TEMPLATES = [
  {
    trigger: /\b(scholarship|fellowship|stipend|fee reimbursement)\b|छात्रवृत्ति|स्कॉलरशिप/i,
    queries: [
      { query: 'scholarship scheme eligibility guidelines documents required', purpose: 'scheme_guidelines', required_subjects: ['education', 'schemes_benefits'] },
      { query: 'scholarship application rejected appeal portal grievance redressal', purpose: 'rejection_and_appeal', required_subjects: ['public_services'] },
      { query: 'state district welfare department instructions ombudsman', purpose: 'departmental_procedures', required_subjects: ['public_services'] },
    ],
  },
  {
    trigger: /\b(salary|wages|unpaid|employer|termination|fired|epf|pf)\b|वेतन|सैलरी|नौकरी/i,
    queries: [
      { query: 'unpaid wages salary payment labour commissioner complaint', purpose: 'wage_claim', required_subjects: ['employment_labour'] },
      { query: 'illegal termination notice compensation labour dispute', purpose: 'termination_protection', required_subjects: ['employment_labour'] },
    ],
  },
  {
    trigger: /\b(property|land|mutation|khatauni|sale deed|bainama|landlord|tenant)\b|संपत्ति|ज़मीन|दाखिल खारिज|किराया/i,
    queries: [
      { query: 'property registration sale deed stamp duty title verification', purpose: 'property_law', required_subjects: ['property_tenancy'] },
      { query: 'land mutation khatauni tehsil revenue grievance portal', purpose: 'revenue_procedure', required_subjects: ['property_tenancy', 'public_services'] },
    ],
  },
  {
    trigger: /\b(pension|vidhwa|old age|divyang|epfo)\b|पेंशन|वृद्धावस्था|विधवा/i,
    queries: [
      { query: 'pension scheme eligibility portal verification status', purpose: 'scheme_eligibility', required_subjects: ['schemes_benefits'] },
      { query: 'pension stopped grievance redressal rti application', purpose: 'grievance_and_rti', required_subjects: ['public_services', 'rti_transparency'] },
    ],
  },
  {
    trigger: /\b(upi|fraud|scam|cyber|bank|unauthorized|debit)\b|ठगी|धोखाधड़ी|साइबर/i,
    queries: [
      { query: 'cybercrime 1930 portal zero liability bank dispute rbi ombudsman', purpose: 'fraud_reporting', required_subjects: ['consumer_finance', 'police_criminal'] },
      { query: 'bnss 173 fir police complaint cyber cell', purpose: 'criminal_reporting', required_subjects: ['police_criminal'] },
    ],
  },
];

export function createRetrievalPlanner() {
  return validateRetrievalPlanner({
    id: 'default_retrieval_planner',

    plan({ query, understanding = null, filters = {} } = {}) {
      const cleanQuery = String(query || '').trim();
      const subQueries = [
        {
          query: cleanQuery,
          purpose: 'primary_citizen_query',
          required_subjects: understanding?.required_knowledge_and_evidence?.subjects || [],
        },
      ];

      for (const tpl of MULTI_AUTHORITY_TEMPLATES) {
        if (tpl.trigger.test(cleanQuery)) {
          for (const sq of tpl.queries) {
            if (!subQueries.some((existing) => existing.purpose === sq.purpose)) {
              subQueries.push(sq);
            }
          }
        }
      }

      for (const issue of understanding?.connected_issues || []) {
        const issueQuery = `${issue.title_en || ''} ${issue.summary_en || ''} ${issue.subject || ''}`.trim();
        if (issueQuery.length >= 6 && !subQueries.some((sq) => sq.query.toLowerCase() === issueQuery.toLowerCase())) {
          subQueries.push({
            query: issueQuery,
            purpose: `connected_issue:${issue.subject || issue.id}`,
            required_subjects: [issue.subject].filter(Boolean),
          });
        }
      }

      const jCodes =
        filters.jurisdiction_codes ||
        understanding?.applicable_jurisdiction?.jurisdiction_codes ||
        ['IN-CENTRAL'];

      const metadataFilters = MetadataFilterSchema.parse({
        ...filters,
        jurisdiction_codes: jCodes,
        state: filters.state ?? understanding?.applicable_jurisdiction?.state ?? null,
        district: filters.district ?? understanding?.applicable_jurisdiction?.district ?? null,
      });

      const needsCurrentFlag = Boolean(
        understanding?.required_knowledge_and_evidence?.needs_current_information ||
          /\b(latest|current|today|2025|2026|new circular|recent amendment|revised rate)\b|ताज़ा|नया नियम|नवीनतम/i.test(cleanQuery)
      );
      const unverifiedJurisdiction = understanding?.applicable_jurisdiction ? !understanding.applicable_jurisdiction.verified : false;

      return RetrievalPlanSchema.parse({
        primary_query: cleanQuery,
        sub_queries: subQueries.slice(0, 8),
        metadata_filters: metadataFilters,
        multi_source_required: subQueries.length > 1 || (understanding?.connected_issues || []).length > 1,
        requires_external_research: needsCurrentFlag || unverifiedJurisdiction,
        external_research_reason: needsCurrentFlag
          ? 'Query references current/recent circulars, rates, or post-cutoff changes.'
          : unverifiedJurisdiction
            ? 'Applicable state/local jurisdiction lacks verified local index coverage.'
            : null,
      });
    },
  });
}
