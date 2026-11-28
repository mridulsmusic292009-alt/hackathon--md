import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';
import { evaluateJurisdictionApplicability } from '../backend/src/reasoning/jurisdictionEngine.js';
import { classifySourceBindingTier, reasonOverEvidence } from '../backend/src/reasoning/evidenceReasoning.js';
import {
  containsSensitiveCredentialRequest,
  generateTargetedClarifications,
} from '../backend/src/reasoning/clarificationEngine.js';
import { assessReliability, enforceSafetyAndRoleGuard } from '../backend/src/reasoning/reliabilityEngine.js';

test('Part 4A (1–5): Simple, Multi-Issue, Hindi/Hinglish, Missing Jurisdiction & Central vs State Applicability', async () => {
  // 1. Simple citizen question (Central RTI) -> grounded official answer & supported reliability outcome
  const simpleRes = await processCitizenGuidance({
    message: 'How do I file a Central Government RTI application online?',
    language: 'en',
  });
  assert.equal(simpleRes.status, 'guidance_ready');
  assert.ok(simpleRes.situation_analysis);
  assert.ok(simpleRes.jurisdiction_applicability);
  assert.ok(simpleRes.decision_plan);
  assert.ok(simpleRes.decision_plan.ordered_next_steps.length >= 1);
  assert.ok(simpleRes.decision_plan.relevant_authorities.length >= 1);
  assert.equal(simpleRes.reliability_assessment.contains_percentage_scores, false);
  assert.ok(['supported_by_official_information', 'partially_verified'].includes(simpleRes.reliability_assessment.outcome));
  assert.equal(classifySourceBindingTier({ doc_type: 'act' }), 'binding_legislation_and_rules');
  assert.equal(classifySourceBindingTier({ doc_type: 'notification' }), 'government_notification');

  // 2. Complex multi-issue situation (salary unpaid + termination threat) -> separates connected issues with relationships
  const multiRes = await processCitizenGuidance({
    message: 'My employer in Lucknow UP has not paid salary for 3 months and threatened to terminate me without notice',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(multiRes.status, 'guidance_ready');
  assert.ok(multiRes.situation_analysis.connected_issues.length >= 2);
  assert.ok(multiRes.situation_analysis.connected_issues[0].relationship_note.includes('Connected issue'));
  assert.ok(multiRes.decision_plan.available_options.length >= 2);

  // 3. Hindi (Devanagari) & Hinglish queries
  const hiRes = await processCitizenGuidance({
    message: 'मेरी वृद्धावस्था पेंशन लखनऊ में रुक गई है',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(hiRes.language, 'hi');
  assert.match(hiRes.reliability_assessment.label, /[\u0900-\u097F]/);

  const hinglishRes = await processCitizenGuidance({
    message: 'Mera employer salary nahi de raha aur naukri se nikalne ki dhamki de raha hai',
    language: 'hinglish',
  });
  assert.equal(hinglishRes.language, 'hinglish');
  assert.ok(hinglishRes.decision_plan.ordered_next_steps.length >= 1);

  // 4. Missing jurisdiction triggers targeted clarification without sensitive credentials
  const clarifyRes = await processCitizenGuidance({
    message: 'My old age pension stopped three months ago',
    language: 'en',
  });
  assert.equal(clarifyRes.status, 'needs_clarification');
  assert.equal(clarifyRes.clarifying_question.id, 'pension_authority_type');
  assert.equal(containsSensitiveCredentialRequest(clarifyRes.clarifying_question.question), false);

  // 5. Central vs State applicability: UP-specific doc never treated as applicable to Central/Maharashtra query
  const mhJuris = evaluateJurisdictionApplicability({
    situation: {
      what_happened: 'Maharashtra pension grievance',
      applicable_jurisdiction: {
        level: 'state',
        state: 'Maharashtra',
        district: null,
        verified: false,
        jurisdiction_codes: ['IN-CENTRAL', 'IN-MH'],
      },
      responsible_authorities: [],
    },
    retrievedSources: [
      { id: 'SRC-UP-SSPY', title: 'UP SSPY Portal', jurisdiction_code: 'IN-UP', review_status: 'verified' },
      { id: 'SRC-CEN-CPGRAMS', title: 'Central CPGRAMS', jurisdiction_code: 'IN-CENTRAL', review_status: 'verified' },
    ],
  });
  const upDoc = mhJuris.document_applicability.find((d) => d.source_id === 'SRC-UP-SSPY');
  const cenDoc = mhJuris.document_applicability.find((d) => d.source_id === 'SRC-CEN-CPGRAMS');
  assert.equal(upDoc.applicability_status, 'state_specific_inapplicable');
  assert.equal(upDoc.legally_applicable, false);
  assert.equal(cenDoc.applicability_status, 'central_applicable');
  assert.equal(cenDoc.legally_applicable, true);
});

test('Part 4A (6–11): Conflicts, Outdated Laws, Unsupported Claims, Missing Evidence, Bad Citations & Multi-Turn Clarification', async () => {
  // 6 & 7 & 8 & 10. Conflicting sources + Outdated/repealed source + Unsupported claim + Incorrect citation rejected
  const reasoning = reasonOverEvidence({
    candidate: {
      detected_issues: [{ title: 'Police FIR', summary: 'Report offence', source_ids: ['SRC-FAKE-404'] }],
      rights_and_options: [{ title: 'Legacy Option', plain_explanation: 'Old IPC option', source_ids: ['SRC-HIST-IPC-1860'] }],
      workflow_steps: [{ step: 1, title: 'File FIR', action: 'Go to station', source_ids: ['SRC-CEN-BNSS-2023-S173'] }],
    },
    retrievedSources: [
      { id: 'SRC-HIST-IPC-1860', title: 'IPC 1860', doc_type: 'act', amendment_status: 'superseded', review_status: 'verified' },
      { id: 'SRC-CEN-BNSS-2023-S173', title: 'BNSS 2023 s.173', doc_type: 'act', amendment_status: 'in_force', review_status: 'verified', effective_date: '2024-07-01' },
    ],
    contradictionReport: {
      contradictions: [
        { type: 'conflicting_documents', severity: 'high', document_ids: ['DOC-A', 'DOC-B'], description: 'Conflicting appeal deadlines', requires_human_review: true },
        { type: 'superseded_document', severity: 'high', document_ids: ['SRC-HIST-IPC-1860'], description: 'IPC replaced by BNS 2023', requires_human_review: false },
      ],
      freshness_warnings: [],
    },
  });

  assert.equal(reasoning.rejected_claims.length, 2);
  assert.ok(reasoning.conflicting_sources.length >= 1);
  assert.ok(reasoning.superseded_or_outdated_warnings.length >= 1);
  const ipcRow = reasoning.applicable_sources_summary.find((s) => s.source_id === 'SRC-HIST-IPC-1860');
  assert.equal(ipcRow.legally_applicable, false);

  const conflictReliability = assessReliability({
    evidenceReasoning: reasoning,
    jurisdictionEval: { jurisdiction_verified: true, inapplicable_document_ids: [] },
    language: 'en',
  });
  assert.equal(conflictReliability.outcome, 'conflicting_information_found');

  // 9. Missing evidence -> no_sufficiently_reliable_source_found
  const emptyReasoning = reasonOverEvidence({ retrievedSources: [], structuredEvidence: [] });
  const emptyReliability = assessReliability({
    evidenceReasoning: emptyReasoning,
    jurisdictionEval: { jurisdiction_verified: true },
    language: 'en',
  });
  assert.equal(emptyReliability.outcome, 'no_sufficiently_reliable_source_found');

  // 11. Multi-turn clarification re-evaluates using stateless session_context & forbids sensitive creds
  const turn1 = generateTargetedClarifications({
    jurisdictionEval: { state: null, material_missing_facts: ['state_or_ut', 'central_vs_state_authority'] },
    sessionContext: [],
    message: 'My pension stopped',
    language: 'en',
  });
  assert.equal(turn1.needs_clarification, true);
  assert.equal(turn1.questions[0].requests_sensitive_credentials, false);
  assert.equal(containsSensitiveCredentialRequest(turn1.questions[0].question), false);

  const turn2 = generateTargetedClarifications({
    jurisdictionEval: { state: 'uttar_pradesh', material_missing_facts: ['state_or_ut', 'central_vs_state_authority'] },
    sessionContext: [{ role: 'user', text: 'Uttar Pradesh pension in Lucknow' }],
    message: 'Please tell me the steps now',
    language: 'en',
  });
  assert.equal(turn2.needs_clarification, false);
});

test('Part 4A (12–17): Safety Non-Override, Financial Fraud, Invalid/Timeout Gemini, Retrieval Failure, Regression & REST API', async () => {
  // 12. Emergency scenarios (immediate danger + child safety + domestic violence) cannot be overridden by Gemini output
  const dangerousQuery = await processCitizenGuidance({
    message: 'He has a knife and is breaking the door right now, help me',
    language: 'en',
  });
  assert.equal(dangerousQuery.status, 'emergency');
  assert.equal(dangerousQuery.urgency, 'immediate');

  const childRes = await processCitizenGuidance({
    message: 'Child beaten badly and missing child alert in Lucknow',
    language: 'en',
  });
  assert.equal(childRes.status, 'emergency');
  assert.ok(childRes.emergency_contacts.some((c) => c.phone_number === '1098'));

  // Direct test of enforceSafetyAndRoleGuard against downgraded Gemini mock response
  const guarded = enforceSafetyAndRoleGuard({
    safetyRisk: { level: 'urgent', alertType: 'domestic_violence_or_threat' },
    response: {
      urgency: 'normal',
      safety_strip: null,
      what_this_means: 'I am your lawyer and guaranteed win.',
      what_to_do_first: 'Do not worry, 100% win guaranteed.',
      limitations: [],
    },
    fallbackCandidate: {
      safety_strip: { message: 'Call 181 or 112', contacts: [] },
    },
    language: 'en',
  });
  assert.equal(guarded.urgency, 'urgent');
  assert.ok(guarded.safety_strip);
  assert.equal(guarded.human_referral.recommended, true);
  assert.ok(!/guaranteed win|i am your lawyer/i.test(guarded.what_this_means));

  // 13. Financial fraud scenario -> keeps 1930 & cyber/RBI human referral
  const fraudRes = await processCitizenGuidance({
    message: 'Someone did UPI fraud and deducted money from my bank account',
    language: 'en',
  });
  assert.equal(fraudRes.urgency, 'urgent');
  assert.ok(fraudRes.safety_strip);
  assert.ok(fraudRes.decision_plan.human_assistance.recommended);

  // 14 & 15. Invalid Gemini response and timeout fall back cleanly with Part 4A outputs intact
  const invalidAiRes = await processCitizenGuidance({
    message: 'Unpaid salary for 2 months in Lucknow UP',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    aiProviderOverride: {
      isAvailable: () => true,
      async checkCalibratedSafetyRisk() { return null; },
      async understandProblem() { return { invalid_garbage: true }; },
      async generateGroundedGuidance() { throw new SyntaxError('Malformed JSON'); },
    },
  });
  assert.equal(invalidAiRes.mode, 'local_fallback');
  assert.ok(invalidAiRes.decision_plan);
  assert.ok(invalidAiRes.reliability_assessment);

  const timeoutAiRes = await processCitizenGuidance({
    message: 'Consumer bought defective fridge in Lucknow',
    language: 'en',
    aiProviderOverride: {
      isAvailable: () => true,
      async checkCalibratedSafetyRisk() { throw new Error('ETIMEDOUT'); },
      async understandProblem() { throw new Error('GEMINI_TIMEOUT'); },
      async generateGroundedGuidance() { throw new Error('GEMINI_TIMEOUT'); },
    },
  });
  assert.equal(timeoutAiRes.status, 'guidance_ready');
  assert.ok(timeoutAiRes.decision_plan.ordered_next_steps.length >= 1);

  // 16. Retrieval provider failure degrades gracefully
  const brokenProviderRes = await processCitizenGuidance({
    message: 'Obscure tax tribunal question in Bihar',
    language: 'en',
    providersOverride: [
      {
        id: 'broken_provider',
        name: 'Broken Provider',
        collectionType: 'custom_test',
        supports: () => true,
        async retrieve() { throw new Error('Provider outage 503'); },
      },
    ],
  });
  assert.ok(['unverified_jurisdiction', 'insufficient_sources', 'guidance_ready'].includes(brokenProviderRes.status));
  assert.ok(brokenProviderRes.reliability_assessment);
  assert.equal(brokenProviderRes.reliability_assessment.factors.retrieval_quality, 'degraded');

  // 17. REST API endpoint POST /api/v1/decision/analyze
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    const apiRes = await fetch(`${baseUrl}/api/v1/decision/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Income certificate delayed at tehsil in Lucknow Uttar Pradesh',
        language: 'en',
        jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
      }),
    });
    assert.equal(apiRes.status, 200);
    const json = await apiRes.json();
    assert.ok(json.situation_analysis);
    assert.ok(json.jurisdiction_applicability);
    assert.ok(json.evidence_reasoning);
    assert.ok(json.decision_plan);
    assert.ok(json.clarification_plan);
    assert.ok(json.reliability_assessment);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
