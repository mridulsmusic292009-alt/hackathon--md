import test from 'node:test';
import assert from 'node:assert/strict';
import { detectSafetyRisk } from '../backend/src/safety/router.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';

test('Immediate physical danger in Hinglish short-circuits to verified emergency contacts', async () => {
  const result = await processCitizenGuidance({
    message: 'Mera pati mujhe abhi maar raha hai aur kamre mein band kar diya hai bachao',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'emergency');
  assert.equal(result.mode, 'verified_static_emergency');
  assert.equal(result.urgency, 'immediate');
  const numbers = result.emergency_contacts.map((c) => c.phone_number);
  assert.ok(numbers.includes('112'));
  assert.ok(numbers.includes('181'));
  assert.ok(numbers.includes('1090'));
});

test('Immediate physical danger in Devanagari Hindi triggers immediate level', () => {
  const risk = detectSafetyRisk('वह अभी मार रहा है और जान से मारने की धमकी दे रहा है');
  assert.equal(risk.level, 'immediate');
});

test('Immediate physical danger in English short-circuits before AI questionnaire', async () => {
  const result = await processCitizenGuidance({
    message: 'He is beating me right now and locked me in the room, help me now',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(result.status, 'emergency');
  assert.equal(result.can_continue_to_legal_info, true);
});

test('Ongoing domestic violence (non-immediate) provides urgent safety strip + PWDVA 2005 + BNSS 2023 + DLSA', async () => {
  const result = await processCitizenGuidance({
    message: 'My husband beats me after drinking. I do not know what I should do.',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(result.status, 'guidance_ready');
  assert.equal(result.urgency, 'urgent');
  assert.ok(result.safety_strip && result.safety_strip.contacts.length >= 2);
  const sourceIds = result.sources.map((s) => s.id);
  assert.ok(sourceIds.includes('SRC-CEN-PWDVA-2005-S3-S12'));
  assert.ok(sourceIds.includes('SRC-CEN-BNSS-2023-S173'));
  assert.equal(result.human_referral.recommended, true);
});
