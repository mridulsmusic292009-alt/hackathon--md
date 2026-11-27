import test from 'node:test';
import assert from 'node:assert/strict';
import { startE2EServer, requestJson } from '../helpers/server.mjs';

test('Tier 2 API Boundaries — Health, Domains, Sources, Checklist, Directory', async (t) => {
  const srv = await startE2EServer();
  try {
    await t.test('T2-HLTH-1..2 & T2-DOM-1..3: Method mismatch, counters, unknown query, domain-source map, RateLimit headers', async () => {
      const postHealth = await requestJson(srv.baseUrl, '/api/v1/health', { method: 'POST', body: {} });
      assert.equal(postHealth.status, 404);
      assert.ok(!postHealth.text.includes('TypeError'));

      const health = await requestJson(srv.baseUrl, '/api/v1/health');
      assert.equal(health.status, 200);
      assert.equal(typeof health.json.token_usage.totalCalls, 'number');
      assert.ok(health.json.token_usage.totalCalls >= 0);

      const domUnknown = await requestJson(srv.baseUrl, '/api/v1/domains?ignored=1');
      assert.equal(domUnknown.status, 200);
      assert.equal(domUnknown.json.domains.length, 10);
      assert.equal(domUnknown.headers.get('ratelimit-limit'), '60');
      assert.ok(Number(domUnknown.headers.get('ratelimit-remaining')) >= 0);

      const allSources = await requestJson(srv.baseUrl, '/api/v1/sources');
      const sourceDomains = new Set(allSources.json.sources.map((s) => s.domain_tag || s.category_domain));
      for (const d of domUnknown.json.domains) {
        if (d.code !== 'general_other') {
          assert.ok(sourceDomains.has(d.code), `Domain ${d.code} missing in sources`);
        }
      }
    });

    await t.test('T2-SRC-1..6: Sources unmatched q, exact district code, unaliased up slug, raw doc_type, notification, Devanagari q', async () => {
      const none = await requestJson(srv.baseUrl, '/api/v1/sources?q=xyznonexistent999');
      assert.equal(none.status, 200);
      assert.equal(none.json.total, 0);
      assert.deepEqual(none.json.sources, []);

      const lko = await requestJson(srv.baseUrl, '/api/v1/sources?jurisdiction=IN-UP-LKO');
      assert.equal(lko.status, 200);
      assert.ok(lko.json.total >= 1);
      assert.ok(lko.json.sources.every((s) => s.jurisdiction_code === 'IN-UP-LKO'));

      const unaliasedUp = await requestJson(srv.baseUrl, '/api/v1/sources?jurisdiction=up');
      assert.equal(unaliasedUp.status, 200);
      assert.equal(unaliasedUp.json.total, 0);

      const rawAct = await requestJson(srv.baseUrl, '/api/v1/sources?doc_type=act');
      assert.equal(rawAct.status, 200);
      assert.ok(rawAct.json.total > 0);
      assert.ok(rawAct.json.sources.every((s) => s.doc_type === 'act' && s.source_category === 'legislation'));

      const notif = await requestJson(srv.baseUrl, '/api/v1/sources?doc_type=notification');
      assert.equal(notif.status, 200);
      assert.equal(notif.json.total, 0);

      const hiQ = await requestJson(srv.baseUrl, `/api/v1/sources?q=${encodeURIComponent('पेंशन')}`);
      assert.equal(hiQ.status, 200);
      assert.ok(hiQ.json.total >= 1);
      assert.ok(hiQ.json.sources.some((s) => s.id === 'SRC-UP-SSPY-PENSION-01'));
    });

    await t.test('T2-CHK-1..6: Checklist empty body, sub_issues priority, dedupe/hinglish, invalid lang, >10 items, malformed JSON', async () => {
      const empty = await requestJson(srv.baseUrl, '/api/v1/checklist', { method: 'POST', body: {} });
      assert.equal(empty.status, 200);
      assert.equal(empty.json.total, 2);

      const subPriority = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: { domains: ['employment_labour'], sub_issues: ['nonexistent_issue'], language: 'en' },
      });
      assert.equal(subPriority.status, 200);
      assert.equal(subPriority.json.total, 2);

      const dedupe = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: {
          sub_issues: ['unpaid_salary', 'unpaid_salary', 'wrongful_termination_threat'],
          language: 'hinglish',
        },
      });
      assert.equal(dedupe.status, 200);
      const ids = dedupe.json.items.map((i) => i.id);
      assert.equal(ids.length, new Set(ids).size);
      assert.match(dedupe.json.items[0].label, /[\u0900-\u097F]/);

      const badLang = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: { language: 'fr' },
      });
      assert.equal(badLang.status, 400);
      assert.equal(badLang.json.error, 'Invalid checklist request');

      const tooMany = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: { domains: Array(11).fill('education') },
      });
      assert.equal(tooMany.status, 400);

      const badJson = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: '{"domains": [',
      });
      assert.equal(badJson.status, 400);
      assert.equal(badJson.json.error, 'Invalid JSON request body.');
    });

    await t.test('T2-DIR-1..5: Directory unverified state, emergency=false, 112 central, portal URL match, unknown category', async () => {
      const mh = await requestJson(srv.baseUrl, '/api/v1/directory?state=maharashtra');
      assert.equal(mh.status, 200);
      assert.equal(mh.json.jurisdiction_verified, false);
      assert.ok(mh.json.contacts.every((c) => c.jurisdiction_code === 'IN-CENTRAL'));
      assert.ok(!mh.json.contacts.some((c) => c.phone_number === '1090'));

      const emergFalse = await requestJson(srv.baseUrl, '/api/v1/directory?state=up&emergency=false');
      assert.equal(emergFalse.status, 200);
      assert.equal(emergFalse.json.total, 29);

      const q112 = await requestJson(srv.baseUrl, '/api/v1/directory?q=112&state=central');
      assert.equal(q112.status, 200);
      assert.ok(q112.json.contacts.some((c) => c.id === 'DIR-ERSS-112' && c.service_type === 'helpline'));

      const qPortal = await requestJson(srv.baseUrl, '/api/v1/directory?q=tele-law.in');
      assert.equal(qPortal.status, 200);
      assert.ok(qPortal.json.contacts.some((c) => c.id === 'DIR-TELELAW' && c.service_type === 'portal'));

      const badCat = await requestJson(srv.baseUrl, '/api/v1/directory?category=nonexistent_cat');
      assert.equal(badCat.status, 200);
      assert.equal(badCat.json.total, 0);
      assert.deepEqual(badCat.json.contacts, []);
    });
  } finally {
    await srv.close();
  }
});

test('Tier 2 API Boundaries — Guide & Draft Validation, Safety, PII & Edge Cases', async (t) => {
  const srv = await startE2EServer();
  try {
    await t.test('T2-GDE-1: Guide message length boundaries (1, whitespace+1, 2, 3000, 3001)', async () => {
      const len1 = await requestJson(srv.baseUrl, '/api/v1/guide', { method: 'POST', body: { message: 'a' } });
      assert.equal(len1.status, 400);

      const trim1 = await requestJson(srv.baseUrl, '/api/v1/guide', { method: 'POST', body: { message: '   a   ' } });
      assert.equal(trim1.status, 400);

      const len2 = await requestJson(srv.baseUrl, '/api/v1/guide', { method: 'POST', body: { message: 'ab' } });
      assert.equal(len2.status, 200);

      const len3000 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'x'.repeat(3000), language: 'en' },
      });
      assert.equal(len3000.status, 200);

      const len3001 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'x'.repeat(3001), language: 'en' },
      });
      assert.equal(len3001.status, 400);
    });

    await t.test('T2-GDE-2..3: Malformed JSON, >64kb body, schema bounds (session_context >8, >1500, invalid enums)', async () => {
      const badJson = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: '{"message": "hello',
      });
      assert.equal(badJson.status, 400);
      assert.equal(badJson.json.error, 'Invalid JSON request body.');

      const huge = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'pension issue', extra: 'a'.repeat(70000) },
      });
      assert.ok(huge.status >= 400);
      assert.ok(huge.json?.error);
      assert.ok(!huge.text.includes('node_modules'));

      const tooManyHistory = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'Explain step 1',
          session_context: Array.from({ length: 9 }, (_, i) => ({
            role: i % 2 === 0 ? 'user' : 'assistant',
            text: 'turn',
          })),
        },
      });
      assert.equal(tooManyHistory.status, 400);

      const longHistoryItem = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'Explain step 1',
          session_context: [{ role: 'user', text: 'y'.repeat(1501) }],
        },
      });
      assert.equal(longHistoryItem.status, 400);

      const badMode = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'pension stopped', response_mode: 'brief' },
      });
      assert.equal(badMode.status, 400);

      const badIntent = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'pension stopped', action_intent: 'delete' },
      });
      assert.equal(badIntent.status, 400);
    });

    await t.test('T2-GDE-4..5: Non-UP emergency excludes 1090, bypass_emergency_card=true, safety_strip persistence', async () => {
      const biharEmerg = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'He is beating me right now in Patna Bihar',
          language: 'en',
          jurisdiction_hint: { state: 'Bihar' },
        },
      });
      assert.equal(biharEmerg.status, 200);
      assert.equal(biharEmerg.json.status, 'emergency');
      const biharPhones = biharEmerg.json.emergency_contacts.map((c) => c.phone_number);
      assert.ok(biharPhones.includes('112') && biharPhones.includes('181'));
      assert.ok(!biharPhones.includes('1090'), 'UP-only 1090 must not appear for Bihar');

      const bypassed = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'My husband is beating me right now and locked me in the room in Lucknow',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
          bypass_emergency_card: true,
        },
      });
      assert.equal(bypassed.status, 200);
      assert.equal(bypassed.json.status, 'guidance_ready');
      assert.equal(bypassed.json.urgency, 'urgent');
      assert.ok(bypassed.json.safety_strip);

      const followUp = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'Explain step 1 please',
          language: 'en',
          action_intent: 'explain_step',
          jurisdiction_hint: { state: 'uttar_pradesh' },
          session_context: [
            { role: 'user', text: 'My husband beats me regularly' },
            { role: 'assistant', text: 'Guidance provided' },
          ],
        },
      });
      assert.equal(followUp.status, 200);
      assert.equal(followUp.json.status, 'guidance_ready');
      assert.equal(followUp.json.urgency, 'urgent');
      assert.ok(followUp.json.safety_strip);
    });

    await t.test('T2-GDE-6..7: Clarification, unverified jurisdiction, translate intent & Devanagari/Aadhaar PII boundaries', async () => {
      const clar = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'My pension has stopped for 5 months', language: 'en' },
      });
      assert.equal(clar.status, 200);
      assert.equal(clar.json.status, 'needs_clarification');
      assert.equal(clar.json.clarifying_question.id, 'pension_authority_type');

      const rajasthan = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'My state pension in Jaipur Rajasthan stopped', language: 'en' },
      });
      assert.equal(rajasthan.status, 200);
      assert.equal(rajasthan.json.status, 'unverified_jurisdiction');
      assert.equal(rajasthan.json.jurisdiction.verified, false);
      assert.equal(rajasthan.json.draft_capability.available, false);
      assert.equal(rajasthan.json.human_referral.recommended, true);

      const hiPiiTranslate = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'मेरा नाम अमित कुमार है, आधार 2345 6789 0123, मेरी बुढ़ापा पेंशन लखनऊ में रुकी है',
          language: 'en',
          action_intent: 'translate',
          jurisdiction_hint: { state: 'uttar_pradesh' },
        },
      });
      assert.equal(hiPiiTranslate.status, 200);
      assert.equal(hiPiiTranslate.json.language, 'en');
      assert.equal(hiPiiTranslate.json.pii_redacted, true);
      assert.ok(hiPiiTranslate.json.redacted_pii_types.includes('person_name'));
      assert.ok(hiPiiTranslate.json.redacted_pii_types.includes('aadhaar'));

      const nonAadhaar = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'My reference number 1234 5678 9012 for pension in Lucknow',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh' },
        },
      });
      assert.equal(nonAadhaar.status, 200);
      assert.ok(!nonAadhaar.json.redacted_pii_types.includes('aadhaar'), '12-digit starting with 1 is not valid Aadhaar');
    });

    await t.test('T2-DRF-1..6: Draft invalid enum, missing field, max lengths, whitespace fallback, precedence, hinglish', async () => {
      const badType = await requestJson(srv.baseUrl, '/api/v1/draft', {
        method: 'POST',
        body: { draft_type: 'unknown_template' },
      });
      assert.equal(badType.status, 400);
      assert.equal(badType.json.error, 'Invalid draft request');

      const missing = await requestJson(srv.baseUrl, '/api/v1/draft', { method: 'POST', body: {} });
      assert.equal(missing.status, 400);

      const name121 = await requestJson(srv.baseUrl, '/api/v1/draft', {
        method: 'POST',
        body: { draft_type: 'up_pension_grievance', details: { applicantName: 'A'.repeat(121) } },
      });
      assert.equal(name121.status, 400);

      const prob1201 = await requestJson(srv.baseUrl, '/api/v1/draft', {
        method: 'POST',
        body: { draft_type: 'up_pension_grievance', details: { problemDetails: 'B'.repeat(1201) } },
      });
      assert.equal(prob1201.status, 400);

      const wsName = await requestJson(srv.baseUrl, '/api/v1/draft', {
        method: 'POST',
        body: { draft_type: 'up_pension_grievance', language: 'en', details: { applicantName: '   ' } },
      });
      assert.equal(wsName.status, 200);
      assert.ok(wsName.json.content.includes('[YOUR FULL NAME]'));

      const deptPrec = await requestJson(srv.baseUrl, '/api/v1/draft', {
        method: 'POST',
        body: {
          draft_type: 'departmental_representation',
          language: 'en',
          details: { sellerName: 'SellerOverride', departmentName: 'DeptFallback' },
        },
      });
      assert.equal(deptPrec.status, 200);
      assert.ok(deptPrec.json.content.includes('SellerOverride'));

      const hinglish = await requestJson(srv.baseUrl, '/api/v1/draft', {
        method: 'POST',
        body: { draft_type: 'up_pension_grievance', language: 'hinglish', details: {} },
      });
      assert.equal(hinglish.status, 200);
      assert.ok(hinglish.json.content.includes('[आपका पूरा नाम]'));
    });
  } finally {
    await srv.close();
  }
});

test(
  'Tier 2 API Boundary — Isolated 429 Rate Limiter Verification (60 req/min)',
  { skip: Boolean(process.env.E2E_BASE_URL) ? 'Skipped on shared external E2E_BASE_URL' : false },
  async () => {
    const srv = await startE2EServer();
    try {
      let lastRes = null;
      for (let i = 1; i <= 60; i++) {
        const res = await requestJson(srv.baseUrl, '/api/v1/health');
        assert.equal(res.status, 200, `Request #${i} should succeed before limit`);
        lastRes = res;
      }
      assert.equal(lastRes.headers.get('ratelimit-remaining'), '0');

      const limited = await requestJson(srv.baseUrl, '/api/v1/health');
      assert.equal(limited.status, 429);
    } finally {
      await srv.close();
    }
  }
);
