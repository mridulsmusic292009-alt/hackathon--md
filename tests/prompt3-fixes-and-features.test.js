import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';
import { redactPII } from '../backend/src/privacy/redactor.js';
import { safeParseModelJson } from '../backend/src/ai/gemini.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';
import { validateAndGroundGuidance } from '../backend/src/rag/validator.js';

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

test('BUG-01: translate intent preserves target interface language across Hinglish/Hindi and English switch', async () => {
  const toEn = await processCitizenGuidance({
    message: 'Meri budhapa pension 6 mahine se nahi aayi Lucknow mein',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    actionIntent: 'translate',
  });
  assert.equal(toEn.language, 'en');
  assert.equal(toEn.status, 'guidance_ready');
  assert.ok(/[A-Za-z]{4,}/.test(toEn.what_this_means));

  const toHi = await processCitizenGuidance({
    message: 'My old age pension has stopped for 6 months in Lucknow',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    actionIntent: 'translate',
  });
  assert.equal(toHi.language, 'hi');
  assert.equal(toHi.status, 'guidance_ready');
  assert.ok(/[\u0900-\u097F]/.test(toHi.what_this_means));

  // New action plan must also strictly obey selected UI language even for Hinglish/Hindi input
  const newEnFromHinglish = await processCitizenGuidance({
    message: 'Meri budhapa pension 6 mahine se nahi aayi Lucknow mein',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    actionIntent: 'new',
  });
  assert.equal(newEnFromHinglish.language, 'en');
  assert.ok(/[A-Za-z]{4,}/.test(newEnFromHinglish.what_this_means));
  assert.ok(!/[\u0900-\u097F]/.test(newEnFromHinglish.what_this_means));
});

test('BUG-02: Generic "Another State (outside UP)" clarification resolves to unverified_jurisdiction', async () => {
  const result = await processCitizenGuidance({
    message: 'Another State (outside UP)',
    language: 'en',
    sessionContext: [
      { role: 'user', text: 'My old age pension has stopped for 4 months' },
      { role: 'assistant', text: 'Is this a UP State pension or Central pension?' },
    ],
  });

  assert.equal(result.status, 'unverified_jurisdiction');
  assert.equal(result.jurisdiction.verified, false);
  assert.ok(result.uncertainty_notes && result.uncertainty_notes.length > 0);
});

test('BUG-03 & BUG-04: PII redactor preserves bank_account label before aadhaar and redacts email, spaced phone, PIN address, and names', () => {
  const text =
    'My name is Anita Verma, account no 234567890123, phone +91 98765 43210, email anita.v@example.com, address House No 14 Sector 5 Lucknow 226010.';
  const { redactedText, hadPii, redactedTypes } = redactPII(text);

  assert.equal(hadPii, true);
  assert.ok(redactedTypes.includes('bank_account'));
  assert.ok(!redactedTypes.includes('aadhaar'));
  assert.ok(redactedTypes.includes('phone'));
  assert.ok(redactedTypes.includes('email'));
  assert.ok(redactedTypes.includes('address'));
  assert.ok(redactedTypes.includes('person_name'));
  assert.ok(!redactedText.includes('234567890123'));
  assert.ok(!redactedText.includes('98765 43210'));
  assert.ok(!redactedText.includes('anita.v@example.com'));
  assert.ok(!redactedText.includes('226010'));
  assert.ok(!redactedText.includes('Anita Verma'));

  const hiName = redactPII('मेरा नाम रमेश शर्मा है और मदद चाहिए');
  assert.equal(hiName.hadPii, true);
  assert.ok(hiName.redactedTypes.includes('person_name'));
  assert.ok(!hiName.redactedText.includes('रमेश शर्मा'));
});

test('BUG-05: Non-UP immediate emergency excludes UP-specific 1090 contact while keeping 112/181', async () => {
  const res = await processCitizenGuidance({
    message: 'Abhi mujhe jaan se maarne ki dhamki de raha hai Patna Bihar mein',
    language: 'en',
    jurisdictionHint: { state: 'Bihar', district: 'Patna' },
  });

  assert.equal(res.status, 'emergency');
  const phones = res.emergency_contacts.map((c) => c.phone_number);
  assert.ok(phones.includes('112'));
  assert.ok(phones.includes('181'));
  assert.ok(!phones.includes('1090'));
});

test('BUG-06: Ongoing domestic violence follow-up keeps urgent safety_strip across short questions', async () => {
  const followUp = await processCitizenGuidance({
    message: 'Please explain step 1 in simple words',
    language: 'en',
    actionIntent: 'explain_step',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    sessionContext: [
      { role: 'user', text: 'My husband beats me after drinking and threatens me.' },
      { role: 'assistant', text: 'Domestic Violence Protection & Safety Steps' },
    ],
  });

  assert.equal(followUp.status, 'guidance_ready');
  assert.equal(followUp.urgency, 'urgent');
  assert.ok(followUp.safety_strip && followUp.safety_strip.contacts.length > 0);
});

test('BUG-07: Valid jurisdiction sources produce zero validation_warnings while fabricated source IDs are stripped', async () => {
  const pensionRes = await processCitizenGuidance({
    message: 'Meri budhapa pension 6 mahine se nahi aayi Lucknow UP mein',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(pensionRes.status, 'guidance_ready');
  assert.equal(pensionRes.validation_warnings, undefined);

  const labourRes = await processCitizenGuidance({
    message: 'Mere malik ne 3 mahine se salary nahi di aur nikalne ki dhamki de raha hai Lucknow mein',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(labourRes.status, 'guidance_ready');
  assert.equal(labourRes.validation_warnings, undefined);

  const fakeCheck = validateAndGroundGuidance(
    {
      ...pensionRes,
      rights_and_options: [
        {
          title: 'Test option',
          plain_explanation: 'Test explanation',
          source_ids: ['SRC-FAKE-999', pensionRes.sources[0].id],
        },
      ],
    },
    pensionRes.sources.map((s) => ({
      ...s,
      section_ref: s.section_or_page,
      jurisdiction_code: s.jurisdiction,
    }))
  );
  assert.ok(!fakeCheck.response.rights_and_options[0].source_ids.includes('SRC-FAKE-999'));
  assert.ok(fakeCheck.warnings.length > 0);
});

test('Gemini safeParseModelJson handles raw JSON, fenced JSON, prose-wrapped JSON, and throws on invalid text', () => {
  assert.deepEqual(safeParseModelJson('{"ok":true,"n":1}'), { ok: true, n: 1 });
  assert.deepEqual(safeParseModelJson('```json\n{"ok":true}\n```'), { ok: true });
  assert.deepEqual(safeParseModelJson('Here is the JSON:\n{"ok":true,"msg":"hi"}\nThanks.'), {
    ok: true,
    msg: 'hi',
  });
  assert.throws(() => safeParseModelJson('not valid json output'));
});

test('BUG-08, BUG-13 & Prompt 3 REST API endpoints (/sources, /checklist, /directory, /guide response modes, /draft)', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // BUG-13: Malformed JSON returns 400 instead of 500
    const badJsonRes = await fetch(`${baseUrl}/api/v1/guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"message": "unclosed json',
    });
    assert.equal(badJsonRes.status, 400);
    const badJsonBody = await badJsonRes.json();
    assert.ok(typeof badJsonBody.error === 'string' && badJsonBody.error.length > 0);

    // BUG-08: Directory search matches source_name & jurisdiction_code and emits service_type
    const rbiDirRes = await fetch(`${baseUrl}/api/v1/directory?state=uttar_pradesh&q=Reserve%20Bank`);
    assert.equal(rbiDirRes.status, 200);
    const rbiDir = await rbiDirRes.json();
    assert.ok(rbiDir.contacts.some((c) => (c.source_name || '').includes('Reserve Bank')));
    for (const c of rbiDir.contacts) {
      assert.ok(['helpline', 'portal', 'office', 'info'].includes(c.service_type));
    }

    const districtDirRes = await fetch(`${baseUrl}/api/v1/directory?state=uttar_pradesh&level=district`);
    assert.equal(districtDirRes.status, 200);
    const districtDir = await districtDirRes.json();
    assert.ok(districtDir.contacts.length > 0);
    assert.ok(districtDir.contacts.every((c) => c.level === 'district'));

    // New Endpoint: GET /api/v1/sources
    const sourcesRes = await fetch(`${baseUrl}/api/v1/sources?jurisdiction=central&doc_type=legislation`);
    assert.equal(sourcesRes.status, 200);
    const sourcesBody = await sourcesRes.json();
    assert.ok(sourcesBody.total >= 5);
    for (const src of sourcesBody.sources) {
      assert.equal(src.source_category, 'legislation');
      assert.equal(src.jurisdiction_code, 'IN-CENTRAL');
      assert.equal(typeof src.verification_warning, 'boolean');
    }

    // New Endpoint: POST /api/v1/checklist
    const chkRes = await fetch(`${baseUrl}/api/v1/checklist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sub_issues: ['unpaid_salary'], language: 'en' }),
    });
    assert.equal(chkRes.status, 200);
    const chkBody = await chkRes.json();
    assert.ok(chkBody.items.length >= 2);
    for (const item of chkBody.items) {
      assert.ok(['source_specified', 'commonly_useful'].includes(item.requirement_level));
    }

    // 3 response modes + rule-based verification_summary (zero fake %) + checklist on /api/v1/guide
    for (const mode of ['simple', 'detailed', 'quick_action']) {
      const guideRes = await fetch(`${baseUrl}/api/v1/guide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'My employer has not paid salary for 3 months in Lucknow UP',
          language: 'en',
          response_mode: mode,
          jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
          intake_context: { started_when: '3 months ago', department_or_party: 'ABC Factory' },
        }),
      });
      assert.equal(guideRes.status, 200);
      const body = await guideRes.json();
      assert.equal(body.response_mode, mode);
      assert.ok(body.verification_summary);
      assert.ok(Array.isArray(body.verification_summary.badges) && body.verification_summary.badges.length > 0);
      assert.ok(!JSON.stringify(body.verification_summary).includes('%'));
      assert.ok(body.verification_summary.epistemic_breakdown.known.length > 10);
      assert.ok(Array.isArray(body.document_checklist) && body.document_checklist.length >= 2);
    }

    // Draft endpoint accepts employerName & departmentName cleanly
    const draftRes = await fetch(`${baseUrl}/api/v1/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draft_type: 'labour_unpaid_wages_complaint',
        language: 'en',
        details: { employerName: 'XYZ Logistics Pvt Ltd', amount: '45000' },
      }),
    });
    assert.equal(draftRes.status, 200);
    const draft = await draftRes.json();
    assert.ok(draft.content.includes('XYZ Logistics Pvt Ltd'));
  } finally {
    await new Promise((r) => server.close(r));
  }
});
