import { validateRetrievalEvaluator } from './contracts.js';
import { createHybridRetriever } from './hybridSearch.js';
import { createPassageRetriever } from './passageRetriever.js';
import { createCitationBuilder, createEvidenceValidator } from './evidenceEngine.js';

export const EVALUATION_DATASET = [
  {
    id: 'EVAL-01-CENTRAL-RTI',
    category: 'legal_public_service',
    query: 'How to file RTI application Section 6 to Central ministry on rtionline.gov.in',
    jurisdiction_codes: ['IN-CENTRAL'],
    expected_keywords: ['rti', 'section 6', 'rtionline'],
    expected_jurisdiction: 'IN-CENTRAL',
    language: 'en',
  },
  {
    id: 'EVAL-02-UP-PENSION',
    category: 'uttar_pradesh_welfare',
    query: 'Uttar Pradesh widow old age pension stopped SSPY verification Lucknow',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO'],
    expected_keywords: ['sspy', 'pension', 'uttar pradesh'],
    expected_jurisdiction: 'IN-UP',
    language: 'en',
  },
  {
    id: 'EVAL-03-EMPLOY-SEMANTIC',
    category: 'employment_semantic',
    query: 'My employer has not paid my salary for 3 months',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-UP'],
    expected_keywords: ['wage', 'salary', 'labour'],
    expected_jurisdiction: 'IN-CENTRAL',
    language: 'en',
  },
  {
    id: 'EVAL-04-CONSUMER',
    category: 'consumer_protection',
    query: 'E-commerce company refused defective product refund consumer helpline 1915',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-UP-LKO'],
    expected_keywords: ['consumer', '1915', 'jagriti'],
    expected_jurisdiction: 'IN-CENTRAL',
    language: 'en',
  },
  {
    id: 'EVAL-05-LEGAL-BNSS',
    category: 'legal_transition',
    query: 'Police refused to register FIR under Section 173 BNSS zero FIR 154 CrPC',
    jurisdiction_codes: ['IN-CENTRAL'],
    expected_keywords: ['bnss', '173', 'fir'],
    expected_jurisdiction: 'IN-CENTRAL',
    language: 'en',
  },
  {
    id: 'EVAL-06-EDUCATION-SCHOLARSHIP',
    category: 'education_welfare',
    query: 'UP student scholarship form rejected objection pending',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-UP'],
    expected_keywords: ['scholarship', 'objection', 'welfare'],
    expected_jurisdiction: 'IN-UP',
    language: 'en',
  },
  {
    id: 'EVAL-07-PROPERTY-TENANCY',
    category: 'property_tenancy',
    query: 'Landlord refusing to return house security deposit and land mutation khatauni delay',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-UP'],
    expected_keywords: ['deposit', 'landlord', 'mutation'],
    expected_jurisdiction: 'IN-UP',
    language: 'en',
  },
  {
    id: 'EVAL-08-MULTI-ISSUE',
    category: 'multi_issue_cyber_bank',
    query: 'UPI fraud money debited and bank branch refused to log dispute under RBI rule',
    jurisdiction_codes: ['IN-CENTRAL'],
    expected_keywords: ['1930', 'rbi', 'fraud'],
    expected_jurisdiction: 'IN-CENTRAL',
    language: 'en',
  },
  {
    id: 'EVAL-09-HINDI-DEVANAGARI',
    category: 'hindi_query',
    query: 'मेरी वृद्धावस्था पेंशन कई महीनों से रुकी हुई है उत्तर प्रदेश',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-UP'],
    expected_keywords: ['pension', 'पेंशन', 'sspy'],
    expected_jurisdiction: 'IN-UP',
    language: 'hi',
  },
  {
    id: 'EVAL-10-HINGLISH',
    category: 'hinglish_query',
    query: 'mera tenant deposit wapas nahi de raha aur malik dhamki de raha hai',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-UP'],
    expected_keywords: ['deposit', 'tenancy', 'police'],
    expected_jurisdiction: 'IN-CENTRAL',
    language: 'hinglish',
  },
  {
    id: 'EVAL-11-OTHER-STATE-MH',
    category: 'multi_state_jurisdiction',
    query: 'Maharashtra consumer grievance Central Consumer Protection Authority 1915',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-MH'],
    expected_keywords: ['consumer', '1915', 'maharashtra'],
    expected_jurisdiction: 'IN-CENTRAL',
    language: 'en',
  },
  {
    id: 'EVAL-12-PUBLIC-SERVICE-CERT',
    category: 'public_services',
    query: 'Income certificate caste certificate delayed on UP e-District portal',
    jurisdiction_codes: ['IN-CENTRAL', 'IN-UP'],
    expected_keywords: ['edistrict', 'certificate', 'uttar pradesh'],
    expected_jurisdiction: 'IN-UP',
    language: 'en',
  },
];

export function createRetrievalEvaluator({
  retriever = createHybridRetriever(),
  passageRetriever = createPassageRetriever(),
  citationBuilder = createCitationBuilder(),
  evidenceValidator = createEvidenceValidator(),
} = {}) {
  return validateRetrievalEvaluator({
    id: 'deterministic_retrieval_evaluator',

    evaluate(dataset = EVALUATION_DATASET, { k = 5 } = {}) {
      const cases = [];
      let totalRelevance = 0;
      let totalRecall = 0;
      let totalPrecision = 0;
      let totalMrr = 0;
      let jurisCorrectCount = 0;
      let totalAuthority = 0;
      let totalFreshness = 0;
      let validCitationsCount = 0;
      let unsupportedCount = 0;
      let failuresCount = 0;

      for (const tc of dataset) {
        const res = retriever.search({
          query: tc.query,
          filters: { jurisdiction_codes: tc.jurisdiction_codes },
          pageSize: k,
        });

        const passages = passageRetriever.extractPassages({
          query: tc.query,
          rankedResults: res.items,
          maxPassagesPerDoc: 1,
          maxTotalPassages: k,
        });
        const { evidence } = citationBuilder.build(passages);
        const validation = evidenceValidator.validate({
          evidence,
          citedSourceIds: evidence.map((e) => e.document_id),
          citedEvidenceIds: evidence.map((e) => e.evidence_id),
        });

        const topItems = res.items.slice(0, k);
        if (topItems.length === 0) failuresCount += 1;

        const isRelevantItem = (item) => {
          const blob = `${item.document.title || ''} ${item.document.content_en || ''} ${item.document.content_hi_plain || ''} ${(item.document.subjects || []).join(' ')}`.toLowerCase();
          return tc.expected_keywords.some((kw) => blob.includes(kw.toLowerCase()));
        };

        const relCount = topItems.filter(isRelevantItem).length;
        const matchedKeywords = tc.expected_keywords.filter((kw) =>
          topItems.some((item) =>
            `${item.document.title || ''} ${item.document.content_en || ''} ${item.document.content_hi_plain || ''}`
              .toLowerCase()
              .includes(kw.toLowerCase())
          )
        ).length;

        const recallAtK = tc.expected_keywords.length > 0 ? matchedKeywords / tc.expected_keywords.length : 0;
        const precisionAtK = topItems.length > 0 ? relCount / topItems.length : 0;
        const firstRelIdx = topItems.findIndex(isRelevantItem);
        const mrr = firstRelIdx >= 0 ? 1 / (firstRelIdx + 1) : 0;

        const topJurisOk = topItems.every((item) => tc.jurisdiction_codes.includes(item.document.jurisdiction_code || 'IN-CENTRAL'));
        if (topJurisOk && topItems.length > 0) jurisCorrectCount += 1;

        const topScore = topItems[0]?.total_score || 0;
        const avgAuth =
          topItems.length > 0
            ? topItems.reduce((a, b) => a + b.authority_score, 0) / topItems.length
            : 0;
        const avgFresh =
          topItems.length > 0
            ? topItems.reduce((a, b) => a + b.freshness_score, 0) / topItems.length
            : 0;

        const citationsClean = validation.invalid_citations.length === 0 && validation.valid_evidence.length > 0;
        if (citationsClean) validCitationsCount += 1;
        if (validation.invalid_citations.length > 0) unsupportedCount += 1;

        totalRelevance += topScore;
        totalRecall += recallAtK;
        totalPrecision += precisionAtK;
        totalMrr += mrr;
        totalAuthority += avgAuth;
        totalFreshness += avgFresh;

        cases.push({
          id: tc.id,
          category: tc.category,
          retrieved_count: topItems.length,
          top_score: Number(topScore.toFixed(4)),
          recall_at_k: Number(recallAtK.toFixed(4)),
          precision_at_k: Number(precisionAtK.toFixed(4)),
          mrr: Number(mrr.toFixed(4)),
          jurisdiction_correct: topJurisOk && topItems.length > 0,
          citations_valid: citationsClean,
        });
      }

      const n = Math.max(1, dataset.length);
      return {
        evaluated_at: new Date().toISOString(),
        k,
        total_queries: dataset.length,
        mean_relevance: Number((totalRelevance / n).toFixed(4)),
        recall_at_k: Number((totalRecall / n).toFixed(4)),
        precision_at_k: Number((totalPrecision / n).toFixed(4)),
        mrr: Number((totalMrr / n).toFixed(4)),
        jurisdiction_accuracy: Number((jurisCorrectCount / n).toFixed(4)),
        mean_authority_score: Number((totalAuthority / n).toFixed(4)),
        mean_freshness_score: Number((totalFreshness / n).toFixed(4)),
        citation_correctness: Number((validCitationsCount / n).toFixed(4)),
        unsupported_claim_rate: Number((unsupportedCount / n).toFixed(4)),
        retrieval_failure_rate: Number((failuresCount / n).toFixed(4)),
        cases,
      };
    },
  });
}
