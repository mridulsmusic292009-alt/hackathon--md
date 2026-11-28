import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';
import { buildUniversalQueryUnderstanding } from '../backend/src/understanding/universalQueryUnderstanding.js';
import {
  ORCHESTRATION_ACTIONS,
  QueryUnderstandingSchema,
  OrchestrationDecisionSchema,
  validateKnowledgeProvider,
} from '../backend/src/knowledge/contracts.js';
import {
  getRegisteredProviders,
  registerKnowledgeProvider,
  resetDefaultProviders,
} from '../backend/src/knowledge/providers.js';
import { orchestrateKnowledgeRetrieval } from '../backend/src/orchestration/universalOrchestrator.js';
import { runInteractionWithFailover } from '../backend/src/ai/gemini.js';

function startTestServer() {
  return new Promise((resolve) => {
    const app = createApp();
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Part 1A (1): Unfamiliar subjects produce valid extensible QueryUnderstanding without topic-pack refusal', async () => {
  const res = await processCitizenGuidance({
    message: 'My cooperative housing society committee refuses to share annual audit accounts with flat members',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.ok(res.query_understanding);
  assert.ok(QueryUnderstandingSchema.safeParse(res.query_understanding).success);
  assert.ok(res.query_understanding.people_and_institutions.includes('cooperative_or_society'));
  assert.ok(OrchestrationDecisionSchema.safeParse(res.orchestration_decision).success);
  assert.ok(ORCHESTRATION_ACTIONS.includes(res.orchestration_decision.action));
  assert.ok(res.workflow_steps.length >= 1);
  assert.ok(res.sources.length >= 1);
});

test('Part 1A (2): Multiple connected problems across domains are extracted and searched across multiple collections', async () => {
  const res = await processCitizenGuidance({
    message: 'My employer has not paid salary for 3 months, threatened to remove me from job, and my landlord is also refusing to return my security deposit',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(res.status, 'guidance_ready');
  assert.ok(res.query_understanding.connected_issues.length >= 3);
  assert.ok(res.query_understanding.people_and_institutions.includes('employer'));
  assert.ok(res.query_understanding.people_and_institutions.includes('landlord_or_tenant'));
  assert.ok(res.query_understanding.dates_and_circumstances.some((d) => /3\s*months/i.test(d)));
  assert.ok(res.sources.some((s) => s.id === 'SRC-CEN-SAMADHAN-LABOUR'));
  assert.ok(res.sources.some((s) => s.id === 'SRC-UNI-TENANCY-SECURITY-DEPOSIT'));
});

test('Part 1A (3): Central and State jurisdictions resolve accurately without conflation', async () => {
  const upRes = await processCitizenGuidance({
    message: 'Meri budhapa pension Lucknow UP mein 4 mahine se ruki hai',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(upRes.query_understanding.applicable_jurisdiction.state, 'uttar_pradesh');
  assert.equal(upRes.query_understanding.applicable_jurisdiction.verified, true);
  assert.ok(upRes.sources.some((s) => s.id === 'SRC-UP-SSPY-PENSION-01'));

  const centralRes = await processCitizenGuidance({
    message: 'My Income Tax ITR refund is pending and I got a Section 143(1) notice',
    language: 'en',
    jurisdictionHint: { state: 'central' },
  });
  assert.equal(centralRes.query_understanding.applicable_jurisdiction.level, 'central');
  assert.ok(centralRes.sources.some((s) => s.id === 'SRC-UNI-INCOME-TAX-GRIEVANCE'));
});

test('Part 1A (4): Missing jurisdiction triggers clarifying question (pension) or flags missing info transparently', async () => {
  const pensionClarify = await processCitizenGuidance({
    message: 'My pension has stopped for 5 months',
    language: 'en',
  });
  assert.equal(pensionClarify.status, 'needs_clarification');
  assert.equal(pensionClarify.clarifying_question.id, 'pension_authority_type');

  const understanding = buildUniversalQueryUnderstanding({
    redactedText: 'Office officer is delaying my file',
    originalText: 'Office officer is delaying my file',
    language: 'en',
    jurisdiction: { level: 'unknown', state: null, district: null, verified: true, jurisdictionCodes: ['IN-CENTRAL'] },
  });
  assert.ok(understanding.missing_information.some((m) => /State or Union Territory/i.test(m)));
});

test('Part 1A (5) & (6): Hindi (Devanagari) and Hinglish queries populate QueryUnderstanding and return grounded guidance', async () => {
  const hindi = await processCitizenGuidance({
    message: 'मेरे मकान मालिक ने किराया जमा डिपॉजिट वापस करने से मना कर दिया है लखनऊ में',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(hindi.status, 'guidance_ready');
  assert.equal(hindi.query_understanding.script_language, 'hi');
  assert.ok(hindi.sources.some((s) => s.id === 'SRC-UNI-TENANCY-SECURITY-DEPOSIT'));

  const hinglish = await processCitizenGuidance({
    message: 'Mere bank khate se UPI fraud mein paise kat gaye aur bank madad nahi kar raha',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(hinglish.query_understanding.script_language, 'hinglish');
  assert.equal(hinglish.urgency, 'urgent');
  assert.ok(hinglish.sources.some((s) => s.id === 'SRC-CEN-CYBERCRIME-1930'));
});

test('Part 1A (7): Insufficient information query populates missing_information and returns transparent limitation', async () => {
  const sparse = await processCitizenGuidance({
    message: 'Help me',
    language: 'en',
  });
  assert.equal(sparse.status, 'insufficient_sources');
  assert.ok(sparse.query_understanding.missing_information.length >= 1);
  assert.ok(['return_limitation_notice', 'refer_human_authority'].includes(sparse.orchestration_decision.action));
  assert.equal(sparse.human_referral.recommended, true);
});

test('Part 1A (8): Questions requiring current information flag needs_current_information and request_external_research without fabrication', async () => {
  const currentRes = await processCitizenGuidance({
    message: 'What is the latest 2026 revised PPF interest rate and updated UP stamp duty circular today?',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(currentRes.query_understanding.required_knowledge_and_evidence.needs_current_information, true);
  assert.equal(currentRes.orchestration_decision.action, 'request_external_research');
  assert.equal(currentRes.orchestration_decision.requires_external_research, true);
  assert.ok(currentRes.uncertainty_notes.some((n) => /current|updated|official portal/i.test(n)));
});

test('Part 1A (9) & (10): Existing topic-pack questions and deterministic emergency scenarios remain intact', async () => {
  const consumer = await processCitizenGuidance({
    message: 'Shopkeeper sold defective mobile phone and refused refund',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(consumer.status, 'guidance_ready');
  assert.ok(consumer.sources.some((s) => s.id === 'SRC-CEN-CPA-2019-NCH'));

  // Even if Gemini is mocked to fail/throw, deterministic emergency router must still fire 112/181!
  const failingMockAI = {
    isAvailable: () => true,
    async checkCalibratedSafetyRisk() {
      throw new Error('Simulated Gemini outage');
    },
    async understandProblem() {
      throw new Error('Simulated Gemini outage');
    },
    async generateGroundedGuidance() {
      throw new Error('Simulated Gemini outage');
    },
  };
  const emergency = await processCitizenGuidance({
    message: 'He is beating me right now and locked me in the room',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh' },
    aiProviderOverride: failingMockAI,
  });
  assert.equal(emergency.status, 'emergency');
  assert.equal(emergency.mode, 'verified_static_emergency');
  assert.ok(emergency.emergency_contacts.some((c) => c.phone_number === '112'));
});

test('Part 1A (11): Retrieval provider failure is isolated cleanly and never crashes orchestrator', async () => {
  const brokenProvider = validateKnowledgeProvider({
    id: 'broken_mock_provider',
    name: 'Broken Mock Provider',
    collectionType: 'mock_db',
    supports: () => true,
    async retrieve() {
      throw new Error('Simulated database connection timeout');
    },
  });

  const understanding = buildUniversalQueryUnderstanding({
    redactedText: 'My employer did not pay salary for 2 months',
    originalText: 'My employer did not pay salary for 2 months',
    language: 'en',
    jurisdiction: { level: 'central', state: null, district: null, verified: true, jurisdictionCodes: ['IN-CENTRAL'] },
  });

  const out = await orchestrateKnowledgeRetrieval({
    query: 'My employer did not pay salary for 2 months',
    understanding,
    providers: [brokenProvider, ...getRegisteredProviders()],
  });

  assert.ok(out.orchestration_decision || out.decision);
  assert.equal(out.decision.retrieval_errors.length, 1);
  assert.equal(out.decision.retrieval_errors[0].provider_id, 'broken_mock_provider');
  assert.ok(out.retrieved_sources.length >= 1, 'Healthy providers still return sources');
});

test('Part 1A (12), (13) & (14): Invalid Gemini output, Gemini timeout, and unverified/fabricated source-grounding fail safely', async () => {
  // 12. Invalid Gemini output fails over cleanly to verified local fallback
  const invalidOutputAI = {
    isAvailable: () => true,
    async understandProblem() {
      return null;
    },
    async generateGroundedGuidance() {
      return { broken_field: 'missing required schema fields' };
    },
  };
  const invalidRes = await processCitizenGuidance({
    message: 'Police refused to file FIR in Lucknow',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    aiProviderOverride: invalidOutputAI,
  });
  assert.equal(invalidRes.status, 'guidance_ready');
  assert.equal(invalidRes.mode, 'local_fallback');
  assert.ok(invalidRes.sources.some((s) => s.id === 'SRC-CEN-BNSS-2023-S173'));

  // 13. Gemini timeout via runInteractionWithFailover aborts cleanly within timeoutMs
  const hangingClient = {
    interactions: {
      create: () => new Promise(() => {}),
    },
  };
  await assert.rejects(
    () =>
      runInteractionWithFailover({
        modelCandidates: ['gemini-4-hydrogen'],
        systemInstruction: 'test',
        inputPayload: 'test',
        responseFormat: { type: 'object' },
        clientOverride: hangingClient,
        timeoutMs: 40,
        maxRetries: 0,
      }),
    /timed out/i
  );

  // 14. Source-grounding failure strips fabricated SRC-FAKE-999 and repealed SRC-HIST-IPC-1860 while keeping valid guidance
  const hallucinatingAI = {
    isAvailable: () => true,
    async understandProblem() {
      return null;
    },
    async generateGroundedGuidance() {
      return {
        problem_summary: 'Police complaint procedure',
        detected_issues: [
          {
            domain: 'police_criminal',
            title: 'FIR Procedure',
            summary: 'File Zero FIR under BNSS s.173',
            recommended_route: 'Police station',
            source_ids: ['SRC-CEN-BNSS-2023-S173', 'SRC-FAKE-HALLUCINATED-999', 'SRC-HIST-IPC-1860'],
          },
        ],
        what_this_means: 'Zero FIR applies across police stations and you get a guaranteed win.',
        rights_and_options: [
          {
            title: 'Zero FIR',
            plain_explanation: 'Report at any police station.',
            source_ids: ['SRC-CEN-BNSS-2023-S173', 'SRC-FAKE-HALLUCINATED-999'],
          },
        ],
        recommended_route: { route_type: 'police', label: 'BNSS s.173' },
        what_to_do_first: 'Visit the nearest police station.',
        workflow_steps: [
          {
            step: 1,
            title: 'Give written complaint',
            action: 'Submit two factual copies.',
            where: 'Police Station',
            what_to_say: 'Please record my FIR.',
            documents_or_info: ['Written complaint'],
            what_happens_next: 'Police evaluate cognizable offence.',
            if_it_does_not_work: 'Write to SP under BNSS s.173(4).',
            source_ids: ['SRC-CEN-BNSS-2023-S173', 'SRC-HIST-IPC-1860'],
          },
        ],
        human_referral: { recommended: true, reason: 'Consult DLSA' },
        uncertainty_notes: [],
        limitations: [],
      };
    },
  };
  const groundedRes = await processCitizenGuidance({
    message: 'How do I file a Zero FIR under BNSS 173?',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    aiProviderOverride: hallucinatingAI,
  });
  assert.equal(groundedRes.status, 'guidance_ready');
  assert.ok(!groundedRes.sources.some((s) => s.id === 'SRC-FAKE-HALLUCINATED-999' || s.id === 'SRC-HIST-IPC-1860'));
  assert.ok(groundedRes.validation_warnings.some((w) => w.includes('SRC-FAKE-HALLUCINATED-999')));
  assert.ok(!/guaranteed win/i.test(groundedRes.what_this_means));
});

test('Part 1A (15): Pluggable KnowledgeProvider works without rewriting orchestrator + REST backward compatibility', async () => {
  try {
    registerKnowledgeProvider({
      id: 'custom_state_api_mock',
      name: 'Mock Official State API Provider',
      collectionType: 'official_api',
      supports: (req) => req.query.toLowerCase().includes('drone'),
      async retrieve() {
        return {
          provider_id: 'custom_state_api_mock',
          collection_name: 'Mock Official State API Provider',
          ok: true,
          error: null,
          sources: [
            {
              id: 'SRC-CEN-DGCA-DRONE-MOCK',
              title: 'DGCA DigitalSky Drone Registration Rules, 2021',
              doc_type: 'rule',
              section_ref: 'Drone Rules 2021 — UIN Registration',
              issuing_authority: 'DGCA, Ministry of Civil Aviation',
              jurisdiction_code: 'IN-CENTRAL',
              domain_tag: 'public_services',
              category_domain: 'public_services',
              effective_date: '2021-08-25',
              amendment_status: 'in_force',
              official_url: 'https://digitalsky.dgca.gov.in/',
              last_verified_at: '2026-11-28',
              review_status: 'verified',
              content_en: 'Register civil drones for a Unique Identification Number (UIN) on DigitalSky.',
              content_hi_plain: 'नागरिक ड्रोन के लिए DigitalSky पोर्टल पर UIN पंजीकरण कराएं।',
            },
          ],
          evidence_references: [
            {
              source_id: 'SRC-CEN-DGCA-DRONE-MOCK',
              passage_id: 'SRC-CEN-DGCA-DRONE-MOCK#P1',
              title: 'DGCA DigitalSky Drone Registration Rules, 2021',
              section_or_page: 'Drone Rules 2021 — UIN Registration',
              official_url: 'https://digitalsky.dgca.gov.in/',
              authority_level: 'subordinate_legislation',
              verification_status: 'verified',
              excerpt: 'Register civil drones on DigitalSky.',
              score: 0.9,
              provider_id: 'custom_state_api_mock',
            },
          ],
          superseded_notices: [],
          conflict_warnings: [],
          top_score: 0.9,
          latency_ms: 1,
        };
      },
    });

    const understanding = buildUniversalQueryUnderstanding({
      redactedText: 'How to register a civilian drone?',
      originalText: 'How to register a civilian drone?',
      language: 'en',
      jurisdiction: { level: 'central', state: null, district: null, verified: true, jurisdictionCodes: ['IN-CENTRAL'] },
    });
    const orch = await orchestrateKnowledgeRetrieval({
      query: 'How to register a civilian drone?',
      understanding,
    });
    assert.ok(orch.decision.selected_providers.includes('custom_state_api_mock'));
    assert.ok(orch.retrieved_sources.some((s) => s.id === 'SRC-CEN-DGCA-DRONE-MOCK'));
  } finally {
    resetDefaultProviders();
  }

  // Backward compatibility check over HTTP
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/v1/guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'My landlord is refusing to return my security deposit',
        language: 'en',
        jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'guidance_ready');
    assert.ok(body.query_understanding);
    assert.ok(body.orchestration_decision);
    assert.ok(Array.isArray(body.sources) && body.sources.length >= 1);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
