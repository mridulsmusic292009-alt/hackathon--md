import test from 'node:test';
import assert from 'node:assert/strict';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';
import { generateDocumentDraft } from '../backend/src/workflows/drafter.js';

test('Workflow A (UP Lucknow Pension): distinguishes UP Jan Sunwai/SSPY grievance from UP RTI (not Central rtionline.gov.in)', async () => {
  const result = await processCitizenGuidance({
    message: 'Meri budhapa pension 6 mahine se nahi aayi hai, Lucknow mein rehta hoon',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'guidance_ready');
  assert.equal(result.jurisdiction.state, 'uttar_pradesh');
  assert.equal(result.jurisdiction.verified, true);
  const sourceIds = result.sources.map((s) => s.id);
  assert.ok(sourceIds.includes('SRC-UP-SSPY-PENSION-01'));
  assert.ok(sourceIds.includes('SRC-UP-IGRS-JANSUNWAI-01'));
  assert.ok(sourceIds.includes('SRC-UP-RTI-ONLINE-01'));
  assert.ok(result.draft_capability.draft_types.includes('up_pension_grievance'));
  assert.ok(result.draft_capability.draft_types.includes('up_rti_status'));
});

test('Workflow A (Ambiguous Pension): asks single plain-language clarifying question before routing', async () => {
  const result = await processCitizenGuidance({
    message: 'My pension has stopped for 6 months and nobody is helping me.',
    language: 'en',
    jurisdictionHint: {},
  });

  assert.equal(result.status, 'needs_clarification');
  assert.equal(result.clarifying_question.id, 'pension_authority_type');
  assert.ok(result.clarifying_question.quick_options.length >= 2);
});

test('Workflow A (Central Pension): routes to CPGRAMS & Central RTI Online', async () => {
  const result = await processCitizenGuidance({
    message: 'My Central government railway pension has stopped for 4 months.',
    language: 'en',
    jurisdictionHint: { state: 'central' },
  });

  assert.equal(result.status, 'guidance_ready');
  assert.equal(result.jurisdiction.level, 'central');
  const sourceIds = result.sources.map((s) => s.id);
  assert.ok(sourceIds.includes('SRC-CEN-CPGRAMS-GRIEVANCE'));
  assert.ok(result.draft_capability.draft_types.includes('central_cpgrams_grievance'));
});

test('Workflow C (Consumer Complaint): cites CPA 2019, NCH 1915, e-Jagriti, and Lucknow District Commission', async () => {
  const result = await processCitizenGuidance({
    message: 'Dukandar ne kharab phone becha hai aur paise wapas nahi kar raha',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'guidance_ready');
  const sourceIds = result.sources.map((s) => s.id);
  assert.ok(sourceIds.includes('SRC-CEN-CPA-2019-NCH'));
  assert.ok(sourceIds.includes('SRC-CEN-EJAGRITI-COMMISSION'));
  assert.ok(sourceIds.includes('SRC-UP-DCDRC-LKO'));
  assert.ok(result.draft_capability.draft_types.includes('consumer_complaint_nch'));
});

test('Police-reporting path cites BNSS 2023 Section 173 (in force 1 July 2024)', async () => {
  const result = await processCitizenGuidance({
    message: 'How do I file a police complaint or Zero FIR if the police station refuses?',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'guidance_ready');
  assert.ok(result.sources.some((s) => s.id === 'SRC-CEN-BNSS-2023-S173'));
});

test('Unsupported state (Bihar pension) refuses to fabricate state portals and discloses unverified status', async () => {
  const result = await processCitizenGuidance({
    message: 'Meri state pension Patna Bihar mein 6 mahine se ruki hui hai',
    language: 'hi',
    jurisdictionHint: {},
  });

  assert.equal(result.status, 'unverified_jurisdiction');
  assert.equal(result.jurisdiction.verified, false);
  assert.equal(result.jurisdiction.state, 'Bihar');
  assert.equal(result.human_referral.recommended, true);
});

test('Document drafter never invents personal data and marks missing details with placeholders', () => {
  const draft = generateDocumentDraft({
    draftType: 'up_pension_grievance',
    language: 'en',
    details: {},
  });

  assert.ok(draft.content.includes('[YOUR FULL NAME]'));
  assert.ok(draft.content.includes('[PENSION / APPLICATION / BILL NO.]'));
  assert.equal(draft.official_portal_url, 'https://jansunwai.up.nic.in/');
});
