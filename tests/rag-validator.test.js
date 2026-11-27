import test from 'node:test';
import assert from 'node:assert/strict';
import { getAllLocalSources, retrieveSources } from '../backend/src/rag/store.js';
import { validateAndGroundGuidance } from '../backend/src/rag/validator.js';

test('Every curated legal source contains full required metadata and is in_force', () => {
  const sources = getAllLocalSources();
  assert.ok(sources.length >= 14);
  for (const s of sources) {
    assert.ok(s.id);
    assert.ok(s.official_url.startsWith('https://'));
    assert.ok(s.last_verified_at);
    assert.equal(s.amendment_status, 'in_force');
    assert.equal(s.review_status, 'verified');
  }
});

test('Validator strips fabricated source_ids and removes forbidden outcome guarantees', async () => {
  const retrieved = await retrieveSources({
    query: 'defective phone refund consumer',
    domain: 'consumer',
    jurisdictionCodes: ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO'],
  });

  const fabricatedCandidate = {
    status: 'guidance_ready',
    mode: 'gemini_live',
    language: 'en',
    pii_redacted: false,
    problem_summary: 'Defective phone dispute',
    urgency: 'normal',
    jurisdiction: { level: 'both', state: 'uttar_pradesh', district: 'Lucknow', verified: true },
    what_this_means: 'You have a guaranteed refund and 100% win here.',
    rights_and_options: [
      {
        title: 'Consumer Rights',
        plain_explanation: 'Backed by CPA 2019',
        source_ids: ['SRC-CEN-CPA-2019-NCH', 'SRC-FAKE-HALLUCINATED-999'],
      },
    ],
    recommended_route: { route_type: 'consumer', label: 'NCH 1915' },
    what_to_do_first: 'Call 1915.',
    workflow_steps: [
      {
        step: 1,
        title: 'Contact NCH',
        action: 'Call 1915',
        where: 'consumerhelpline.gov.in',
        what_to_say: 'I have a defective phone.',
        documents_or_info: ['Bill'],
        what_happens_next: 'You will get a guaranteed refund.',
        if_it_does_not_work: 'File on e-Jagriti',
        source_ids: ['SRC-CEN-CPA-2019-NCH', 'SRC-FAKE-HALLUCINATED-999'],
      },
    ],
    contacts: [],
    draft_capability: { available: true, draft_types: ['consumer_complaint_nch'] },
    human_referral: { recommended: false, reason: 'Optional' },
    sources: [],
    limitations: [],
  };

  const result = validateAndGroundGuidance(fabricatedCandidate, retrieved);
  assert.equal(result.ok, true);
  assert.ok(result.warnings.some((w) => w.includes('SRC-FAKE-HALLUCINATED-999')));
  assert.ok(!result.response.rights_and_options[0].source_ids.includes('SRC-FAKE-HALLUCINATED-999'));
  assert.ok(!/guaranteed refund/i.test(result.response.what_this_means));
  assert.ok(result.response.limitations.some((l) => /not a lawyer/i.test(l)));
});
