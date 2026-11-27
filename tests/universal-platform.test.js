import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';
import { generateDocumentDraft, SUPPORTED_DRAFT_TYPES } from '../backend/src/workflows/drafter.js';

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

test('Multi-issue understanding: unpaid salary + termination threat are detected separately with grounded labour options', async () => {
  const result = await processCitizenGuidance({
    message: 'My employer has not paid me for three months, and when I asked him, he threatened to remove me from the job.',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'guidance_ready');
  assert.ok(result.detected_issues.length >= 2, 'Expected both salary and termination issues detected');
  const subIssues = result.detected_issues.map((i) => i.sub_issue);
  assert.ok(subIssues.includes('unpaid_salary'));
  assert.ok(subIssues.includes('wrongful_termination_threat'));
  const sourceIds = result.sources.map((s) => s.id);
  assert.ok(sourceIds.includes('SRC-CEN-SAMADHAN-LABOUR'));
  assert.ok(sourceIds.includes('SRC-UP-LABOUR-01'));
  assert.ok(result.draft_capability.draft_types.includes('labour_unpaid_wages_complaint'));
});

test('Multi-issue cross-domain: UPI fraud + bank refusal triggers 1930 alert and both cyber + RBI Ombudsman routes', async () => {
  const result = await processCitizenGuidance({
    message: 'UPI fraud happened and Rs 5000 deducted without consent, and my bank branch is refusing to help',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'guidance_ready');
  assert.equal(result.urgency, 'urgent');
  assert.equal(result.safety_alert?.alert_type, 'financial_fraud');
  assert.ok(result.safety_alert.contacts.some((c) => c.phone_number === '1930'));
  assert.ok(result.detected_issues.length >= 2);
  const sourceIds = result.sources.map((s) => s.id);
  assert.ok(sourceIds.includes('SRC-CEN-CYBERCRIME-1930'));
  assert.ok(sourceIds.includes('SRC-CEN-RBI-CMS-14448'));
  assert.ok(result.draft_capability.draft_types.includes('bank_upi_fraud_dispute'));
});

test('Multi-issue public services: UP certificate delay + bribery demand surfaces e-District & anti-corruption options', async () => {
  const result = await processCitizenGuidance({
    message: 'Mera caste certificate delay ho raha hai aur clerk bribe rishwat maang raha hai Lucknow mein',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'guidance_ready');
  const subIssues = result.detected_issues.map((i) => i.sub_issue);
  assert.ok(subIssues.includes('certificates_edistrict'));
  assert.ok(subIssues.includes('bribery_vigilance'));
  const sourceIds = result.sources.map((s) => s.id);
  assert.ok(sourceIds.includes('SRC-UP-EDISTRICT-01'));
  assert.ok(sourceIds.includes('SRC-CEN-CVC-BRIBERY'));
});

test('Child emergency short-circuits immediately to 1098 Childline and 112', async () => {
  const result = await processCitizenGuidance({
    message: 'Mere pados mein ek bachcha kho gaya hai aur child marriage ho rahi hai',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'emergency');
  assert.equal(result.alert_type, 'child_safety');
  const phones = result.emergency_contacts.map((c) => c.phone_number);
  assert.ok(phones.includes('1098'));
  assert.ok(phones.includes('112'));
});

test('Domains A-I coverage: Elderly care (14567 + BNSS 144), UP Ration, UP Land Mutation, Education, Electricity 1912, Health PM-JAY 14555', async () => {
  const elderly = await processCitizenGuidance({
    message: 'My old parents were kicked out and not receiving maintenance kharcha',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(elderly.status, 'guidance_ready');
  assert.equal(elderly.safety_alert?.alert_type, 'elderly_support');
  assert.ok(elderly.sources.some((s) => s.id === 'SRC-CEN-ELDERLINE-14567'));
  assert.ok(elderly.sources.some((s) => s.id === 'SRC-CEN-BNSS-2023-S144'));

  const ration = await processCitizenGuidance({
    message: 'UP ration card mein naam nahi jud raha aur kotedar anaj nahi de raha',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.ok(ration.sources.some((s) => s.id === 'SRC-UP-FCS-RATION-01'));

  const land = await processCitizenGuidance({
    message: 'UP Bhulekh khatauni aur dakhil-kharij mutation ruka hai',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.ok(land.sources.some((s) => s.id === 'SRC-UP-BHULEKH-01'));
  assert.ok(land.sources.some((s) => s.id === 'SRC-UP-RCCMS-VAAD-01'));

  const edu = await processCitizenGuidance({
    message: 'My UP scholarship is delayed and university withheld marksheet',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.ok(edu.sources.some((s) => s.id === 'SRC-UP-SCHOLARSHIP-01'));
  assert.ok(edu.sources.some((s) => s.id === 'SRC-CEN-UGC-SAMADHAAN'));

  const electricity = await processCitizenGuidance({
    message: 'UPPCL electricity bill bahut zyada aaya hai Lucknow mein',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.ok(electricity.sources.some((s) => s.id === 'SRC-UP-UPPCL-1912'));

  const health = await processCitizenGuidance({
    message: 'Hospital refused Ayushman card treatment and demanding cash',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.ok(health.sources.some((s) => s.id === 'SRC-CEN-PMJAY-14555'));
});

test('Domain J (unexpected/novel problem) discloses uncertainty honestly while still offering verified grievance & legal-aid routes', async () => {
  const result = await processCitizenGuidance({
    message: 'A large stray neem tree tilted over my roof boundary and local officials are ignoring it',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'insufficient_sources');
  assert.ok(result.uncertainty_notes.length > 0);
  assert.equal(result.human_referral.recommended, true);
  assert.ok(result.workflow_steps.length >= 1);
  assert.ok(result.sources.length >= 1);
});

test('Multi-turn follow-up supports simpler & summarize modes without restarting session', async () => {
  const simpler = await processCitizenGuidance({
    message: 'Please explain in simpler words',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    sessionContext: [
      { role: 'user', text: 'My employer has not paid me for 3 months and threatened to remove me.' },
      { role: 'assistant', text: 'Unpaid salary & termination guidance' },
    ],
    actionIntent: 'simpler',
  });

  assert.equal(simpler.status, 'guidance_ready');
  assert.equal(simpler.follow_up_mode, 'simpler');
  assert.ok(simpler.what_this_means.startsWith('In simple words:'));
});

test('All 10 document draft templates return confirmation checklists, draft-only flags, and placeholders', () => {
  assert.equal(SUPPORTED_DRAFT_TYPES.length, 10);
  for (const draftType of SUPPORTED_DRAFT_TYPES) {
    const draft = generateDocumentDraft({ draftType, language: 'en', details: {} });
    assert.equal(draft.draft_type, draftType);
    assert.equal(draft.is_draft_only, true);
    assert.ok(Array.isArray(draft.fields_to_confirm) && draft.fields_to_confirm.length >= 3);
    assert.ok(draft.official_portal_url.startsWith('https://'));
    assert.ok(draft.content.includes('[YOUR FULL NAME]'));
  }
});

test('Smart Directory search & Domains registry REST endpoints work cleanly', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const domainsRes = await fetch(`${baseUrl}/api/v1/domains`);
    assert.equal(domainsRes.status, 200);
    const domainsJson = await domainsRes.json();
    assert.equal(domainsJson.domains.length, 10);
    assert.ok(domainsJson.jurisdictions.some((j) => j.code === 'IN-UP'));

    const dirSearchRes = await fetch(`${baseUrl}/api/v1/directory?q=1930&state=uttar_pradesh`);
    assert.equal(dirSearchRes.status, 200);
    const dirJson = await dirSearchRes.json();
    assert.ok(dirJson.total >= 1);
    assert.ok(dirJson.contacts.some((c) => c.phone_number === '1930'));

    const labourDirRes = await fetch(`${baseUrl}/api/v1/directory?domain=employment_labour`);
    assert.equal(labourDirRes.status, 200);
    const labourJson = await labourDirRes.json();
    assert.ok(labourJson.contacts.some((c) => c.id === 'DIR-SAMADHAN-LABOUR'));
    assert.ok(labourJson.contacts.some((c) => c.id === 'DIR-UP-LABOUR'));

    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    const health = await healthRes.json();
    assert.equal(health.domains_count, 10);
    assert.ok(health.sources_count >= 25);
    assert.ok(health.directory_count >= 25);
    assert.equal(health.privacy_policy.redacted_request_logging, true);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
