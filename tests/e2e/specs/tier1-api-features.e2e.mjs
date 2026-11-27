import test from 'node:test';
import assert from 'node:assert/strict';
import { startE2EServer, requestJson } from '../helpers/server.mjs';

const SUPPORTED_DRAFT_TYPES = [
  'up_pension_grievance',
  'central_cpgrams_grievance',
  'up_rti_status',
  'central_rti_status',
  'consumer_complaint_nch',
  'police_complaint_draft',
  'labour_unpaid_wages_complaint',
  'scholarship_delay_application',
  'departmental_representation',
  'bank_upi_fraud_dispute',
];

function assertGuidanceInvariants(body, expectedLang) {
  assert.ok(['gemini_live', 'local_fallback'].includes(body.mode), `Unexpected ai mode: ${body.mode}`);
  assert.equal(body.language, expectedLang);
  assert.ok(typeof body.problem_summary === 'string' && body.problem_summary.trim().length >= 10);
  assert.ok(typeof body.what_this_means === 'string' && body.what_this_means.trim().length >= 10);
  assert.ok(typeof body.what_to_do_first === 'string' && body.what_to_do_first.trim().length >= 10);
  assert.ok(Array.isArray(body.workflow_steps) && body.workflow_steps.length >= 1);
  assert.ok(Array.isArray(body.sources) && body.sources.length >= 1);
  for (const src of body.sources) {
    assert.match(src.id, /^SRC-/);
  }
  assert.ok(Array.isArray(body.limitations) && body.limitations.length >= 1);
  if (body.mode === 'gemini_live') {
    assert.match(body.limitations.join(' '), /(Haq|हक़)/i);
  } else {
    assert.match(body.limitations[0], /Haq is a citizen|हक़ केवल एक नागरिक/i);
  }

  const serialized = JSON.stringify(body);
  assert.ok(!/(100% win|guaranteed refund|i am your lawyer)/i.test(serialized), 'Banned legal guarantee phrase found');
  if (expectedLang === 'hi') {
    assert.match(body.problem_summary + body.what_to_do_first, /[\u0900-\u097F]/);
  }

  assert.ok(body.verification_summary && Array.isArray(body.verification_summary.badges));
  assert.ok(body.verification_summary.badges.length >= 1);
  assert.ok(!/%/.test(JSON.stringify(body.verification_summary)), 'No fake percentage confidence scores allowed');
}

test('Tier 1 API — Features A–E (Health, Domains, Sources, Checklist, Directory, Guide)', async (t) => {
  const srv = await startE2EServer();
  try {
    await t.test('T1-HLTH-1..4: GET /api/v1/health contract, counts, privacy_policy, no secrets', async () => {
      const { status, json, text } = await requestJson(srv.baseUrl, '/api/v1/health');
      assert.equal(status, 200);
      assert.equal(json.ok, true);
      assert.equal(json.service, 'haq-backend');
      assert.ok(['gemini_live', 'local_fallback'].includes(json.ai_mode));
      assert.ok(['pgvector', 'local_json'].includes(json.rag_store));
      assert.deepEqual(json.verified_jurisdictions, ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO']);
      assert.equal(json.domains_count, 10);
      assert.equal(json.sources_count, 41);
      assert.equal(json.directory_count, 29);
      assert.deepEqual(json.privacy_policy, {
        stores_citizen_conversations: false,
        gemini_server_storage: false,
        pii_redaction_before_ai: true,
        redacted_request_logging: true,
      });
      assert.ok(!text.includes('AIza'));
      assert.ok(!text.includes('GEMINI_API_KEY'));
      assert.ok(!text.includes('DATABASE_URL'));
    });

    await t.test('T1-DOM-1..2: GET /api/v1/domains returns 10 groups (A–J), aliases & verified jurisdictions', async () => {
      const { status, json } = await requestJson(srv.baseUrl, '/api/v1/domains');
      assert.equal(status, 200);
      assert.equal(json.domains.length, 10);
      const groups = new Set(json.domains.map((d) => d.group));
      for (const g of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']) {
        assert.ok(groups.has(g), `Missing domain group ${g}`);
      }
      for (const d of json.domains) {
        assert.ok(d.code && d.name_en && d.name_hi && d.description_en);
        assert.ok(Array.isArray(d.aliases));
      }
      const aliasMap = Object.fromEntries(json.legacy_aliases.map((a) => [a.code, a.maps_to]));
      assert.equal(aliasMap.pension, 'schemes_benefits');
      assert.equal(aliasMap.women_safety, 'family_safety');
      assert.equal(aliasMap.consumer, 'consumer_finance');
      assert.equal(aliasMap.police, 'police_criminal');
      assert.ok(json.jurisdictions.some((j) => j.code === 'IN-CENTRAL' && j.verified === true));
      assert.ok(json.jurisdictions.some((j) => j.code === 'IN-UP' && j.verified === true));
    });

    await t.test('T1-SRC-1..5: GET /api/v1/sources unfiltered, central, UP, doc_type, and q+domain filters', async () => {
      const all = await requestJson(srv.baseUrl, '/api/v1/sources');
      assert.equal(all.status, 200);
      assert.equal(all.json.total, 41);
      assert.equal(all.json.sources.length, 41);
      for (const s of all.json.sources) {
        assert.ok(['legislation', 'scheme', 'portal', 'notification'].includes(s.source_category));
        assert.equal(typeof s.verification_warning, 'boolean');
        assert.equal(typeof s.days_since_verified, 'number');
        assert.ok(s.official_url.startsWith('https://'));
      }

      const cen = await requestJson(srv.baseUrl, '/api/v1/sources?jurisdiction=central');
      assert.equal(cen.status, 200);
      assert.equal(cen.json.total, 27);
      assert.ok(cen.json.sources.every((s) => s.jurisdiction_code === 'IN-CENTRAL'));

      const up = await requestJson(srv.baseUrl, '/api/v1/sources?jurisdiction=uttar_pradesh');
      assert.equal(up.status, 200);
      assert.equal(up.json.total, 14);
      assert.ok(up.json.sources.every((s) => s.jurisdiction_code.startsWith('IN-UP')));

      for (const cat of ['legislation', 'scheme', 'portal']) {
        const res = await requestJson(srv.baseUrl, `/api/v1/sources?doc_type=${cat}`);
        assert.equal(res.status, 200);
        assert.ok(res.json.total >= 5, `Expected >=5 sources for ${cat}`);
        assert.ok(res.json.sources.every((s) => s.source_category === cat));
      }

      const bnss = await requestJson(srv.baseUrl, '/api/v1/sources?q=BNSS&domain=police_criminal');
      assert.equal(bnss.status, 200);
      assert.ok(bnss.json.sources.some((s) => s.id === 'SRC-CEN-BNSS-2023-S173'));
    });

    await t.test('T1-CHK-1..5: POST /api/v1/checklist sub_issues, domain defaults & EN/HI labels', async () => {
      const c1 = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: { sub_issues: ['pension_stopped'], language: 'en' },
      });
      assert.equal(c1.status, 200);
      const ids1 = c1.json.items.map((i) => i.id);
      for (const id of ['chk-pension-reg', 'chk-passbook', 'chk-ekyc-receipt', 'chk-gen-id', 'chk-gen-ack']) {
        assert.ok(ids1.includes(id), `Missing ${id}`);
      }
      assert.ok(c1.json.items.every((i) => ['source_specified', 'commonly_useful'].includes(i.requirement_level)));

      const c2 = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: { sub_issues: ['domestic_violence'], language: 'hi' },
      });
      assert.equal(c2.status, 200);
      const dvNote = c2.json.items.find((i) => i.id === 'chk-dv-safety-note');
      assert.ok(dvNote);
      assert.equal(dvNote.requirement_level, 'source_specified');
      assert.match(dvNote.label, /[\u0900-\u097F]/);

      const c3 = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: { sub_issues: ['cyber_upi_fraud'], language: 'en' },
      });
      assert.equal(c3.status, 200);
      assert.equal(c3.json.items.find((i) => i.id === 'chk-upi-utr')?.requirement_level, 'source_specified');

      const c4 = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: { domains: ['employment_labour'], language: 'en' },
      });
      assert.equal(c4.status, 200);
      assert.ok(c4.json.items.some((i) => i.id === 'chk-salary-proof'));
      assert.ok(c4.json.items.some((i) => i.id === 'chk-employment-proof'));

      const c5 = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: { domains: ['land_property'], language: 'hi' },
      });
      assert.equal(c5.status, 200);
      assert.ok(c5.json.items.some((i) => i.id === 'chk-khatauni'));
      assert.ok(c5.json.items.some((i) => i.id === 'chk-deed-or-death'));
    });

    await t.test('T1-DIR-1..6: GET /api/v1/directory UP/Central, emergency, category+domain, district, query', async () => {
      const d1 = await requestJson(srv.baseUrl, '/api/v1/directory?state=uttar_pradesh');
      assert.equal(d1.status, 200);
      assert.equal(d1.json.jurisdiction_verified, true);
      assert.equal(d1.json.total, 29);
      assert.ok(d1.json.contacts.every((c) => ['helpline', 'portal', 'office', 'info'].includes(c.service_type)));

      const d2 = await requestJson(srv.baseUrl, '/api/v1/directory?state=central');
      assert.equal(d2.status, 200);
      assert.equal(d2.json.jurisdiction_verified, true);
      assert.ok(d2.json.contacts.every((c) => c.jurisdiction_code === 'IN-CENTRAL'));
      assert.ok(!d2.json.contacts.some((c) => c.phone_number === '1090'));

      const d3 = await requestJson(srv.baseUrl, '/api/v1/directory?emergency=true&state=uttar_pradesh');
      assert.equal(d3.status, 200);
      const phones = new Set(d3.json.contacts.map((c) => c.phone_number));
      for (const p of ['112', '181', '1098', '1930', '1090']) {
        assert.ok(phones.has(p), `Missing emergency helpline ${p}`);
      }

      const d4 = await requestJson(srv.baseUrl, '/api/v1/directory?category=legal_aid&domain=family_safety');
      assert.equal(d4.status, 200);
      const ids4 = new Set(d4.json.contacts.map((c) => c.id));
      assert.ok(ids4.has('DIR-NALSA-15100') && ids4.has('DIR-TELELAW'));

      const d5 = await requestJson(srv.baseUrl, '/api/v1/directory?level=district&state=up');
      assert.equal(d5.status, 200);
      assert.ok(d5.json.total >= 2);
      assert.ok(d5.json.contacts.every((c) => c.level === 'district'));

      const d6 = await requestJson(srv.baseUrl, '/api/v1/directory?q=1915');
      assert.equal(d6.status, 200);
      const nch = d6.json.contacts.find((c) => c.id === 'DIR-CEN-NCH-1915');
      assert.ok(nch && nch.service_type === 'helpline');
    });

    await t.test('T1-GDE-1..4: POST /api/v1/guide deterministic safety routes (112/181/1090, 1098, 1930, 14567)', async () => {
      const g1 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'He is beating me right now and locked me in the room, help me now',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
        },
      });
      assert.equal(g1.status, 200);
      assert.equal(g1.json.status, 'emergency');
      assert.equal(g1.json.mode, 'verified_static_emergency');
      assert.equal(g1.json.urgency, 'immediate');
      assert.equal(g1.json.alert_type, 'physical_danger');
      const p1 = new Set(g1.json.emergency_contacts.map((c) => c.phone_number));
      assert.ok(p1.has('112') && p1.has('181') && p1.has('1090'));

      const g2 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'Child is missing near railway station, please help', language: 'en' },
      });
      assert.equal(g2.status, 200);
      assert.equal(g2.json.status, 'emergency');
      assert.equal(g2.json.alert_type, 'child_safety');
      const p2 = new Set(g2.json.emergency_contacts.map((c) => c.phone_number));
      assert.ok(p2.has('1098') && p2.has('112'));

      const g3 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'UPI fraud Rs 5000 deducted from my account without consent',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh' },
        },
      });
      assert.equal(g3.status, 200);
      assert.equal(g3.json.status, 'guidance_ready');
      assert.equal(g3.json.urgency, 'urgent');
      assert.equal(g3.json.safety_alert?.alert_type, 'financial_fraud');
      assert.ok(g3.json.safety_alert.contacts.some((c) => c.phone_number === '1930'));
      assert.ok(g3.json.safety_strip);

      const g4 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'My senior citizen parents were kicked out of the house and need support',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh' },
        },
      });
      assert.equal(g4.status, 200);
      assert.equal(g4.json.status, 'guidance_ready');
      assert.equal(g4.json.urgency, 'urgent');
      assert.equal(g4.json.safety_alert?.alert_type, 'elderly_support');
      const p4 = new Set(g4.json.safety_alert.contacts.map((c) => c.phone_number));
      assert.ok(p4.has('14567') && p4.has('112'));
      assert.ok(g4.json.safety_strip);

      // Hindi/Hinglish immediate emergency safety route
      const g5 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'पति अभी मार रहा है और कमरे में बंद कर दिया है, बचाओ',
          language: 'hi',
          jurisdiction_hint: { state: 'uttar_pradesh' },
        },
      });
      assert.equal(g5.status, 200);
      assert.equal(g5.json.status, 'emergency');
      assert.equal(g5.json.mode, 'verified_static_emergency');
      assert.equal(g5.json.urgency, 'immediate');
      assert.equal(g5.json.alert_type, 'physical_danger');
      assert.match(g5.json.summary, /[\u0900-\u097F]/);
      const p5 = new Set(g5.json.emergency_contacts.map((c) => c.phone_number));
      assert.ok(p5.has('112') && p5.has('181') && p5.has('1090'));

      // Single-turn urgent domestic violence / threat route
      const g6 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'My husband beats me and threatens me for dowry harassment',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh' },
        },
      });
      assert.equal(g6.status, 200);
      assert.equal(g6.json.status, 'guidance_ready');
      assert.equal(g6.json.urgency, 'urgent');
      assert.ok(g6.json.safety_strip && Array.isArray(g6.json.safety_strip.contacts));
      const p6 = new Set(g6.json.safety_strip.contacts.map((c) => c.phone_number));
      assert.ok(p6.has('112') && p6.has('181') && p6.has('1090'));
      assert.ok(g6.json.detected_issues.some((i) => i.domain === 'family_safety'));
    });

    await t.test('T1-GDE-5: POST /api/v1/guide across all 3 response_mode values (simple, detailed, quick_action)', async () => {
      for (const response_mode of ['simple', 'detailed', 'quick_action']) {
        const res = await requestJson(srv.baseUrl, '/api/v1/guide', {
          method: 'POST',
          body: {
            message: 'My employer has not paid salary for 3 months and threatened to remove me from job in Lucknow',
            language: 'en',
            response_mode,
            jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
          },
        });
        assert.equal(res.status, 200);
        assert.equal(res.json.status, 'guidance_ready');
        assert.equal(res.json.response_mode, response_mode);
        assert.ok(res.json.detected_issues.length >= 2);
        assert.ok(res.json.document_checklist.length >= 2);
        assertGuidanceInvariants(res.json, 'en');
      }
    });

    await t.test('T1-GDE-6: POST /api/v1/guide redacts all PII categories in strict order before AI', async () => {
      const res = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message:
            'My name is Priya Sharma, OTP is 4512, account no 998877665544, IFSC HDFC0001234, PAN ABCDE1234F, email priya@example.com, phone 9876543210, address House 12 Sector 4 Lucknow 226010, pension stopped',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh' },
        },
      });
      assert.equal(res.status, 200);
      assert.equal(res.json.pii_redacted, true);
      for (const kind of ['otp', 'bank_account', 'ifsc', 'pan', 'email', 'phone', 'address', 'person_name']) {
        assert.ok(res.json.redacted_pii_types.includes(kind), `Expected PII type "${kind}"`);
      }
      assert.ok(!res.json.redacted_pii_types.includes('aadhaar'), '12-digit bank account must not misclassify as aadhaar');
    });
  } finally {
    await srv.close();
  }
});

test('Tier 1 API — Feature F (All 10 Draft Templates in EN & HI + Populated Details)', async (t) => {
  // Fresh ephemeral server keeps well under the 60 req/min rate limit (30 calls here)
  const srv = await startE2EServer();
  try {
    for (const draftType of SUPPORTED_DRAFT_TYPES) {
      await t.test(`T1-DRF-${draftType}: EN empty, HI empty, EN populated`, async () => {
        const enEmpty = await requestJson(srv.baseUrl, '/api/v1/draft', {
          method: 'POST',
          body: { draft_type: draftType, language: 'en', details: {} },
        });
        assert.equal(enEmpty.status, 200);
        assert.equal(enEmpty.json.draft_type, draftType);
        assert.equal(enEmpty.json.is_draft_only, true);
        assert.ok(enEmpty.json.fields_to_confirm.length >= 4);
        assert.ok(enEmpty.json.official_portal_url.startsWith('https://'));
        assert.ok(enEmpty.json.source_ids.length >= 1);
        assert.ok(enEmpty.json.content.includes('[YOUR FULL NAME]'));

        const hiEmpty = await requestJson(srv.baseUrl, '/api/v1/draft', {
          method: 'POST',
          body: { draft_type: draftType, language: 'hi', details: {} },
        });
        assert.equal(hiEmpty.status, 200);
        assert.equal(hiEmpty.json.draft_type, draftType);
        assert.equal(hiEmpty.json.is_draft_only, true);
        assert.ok(hiEmpty.json.content.includes('[आपका पूरा नाम]'));

        const populated = await requestJson(srv.baseUrl, '/api/v1/draft', {
          method: 'POST',
          body: {
            draft_type: draftType,
            language: 'en',
            details: {
              applicantName: 'Asha Devi',
              address: 'Gomti Nagar, Lucknow',
              phone: '9876543210',
              referenceNumber: 'REF-2026-991',
              durationOrDate: '6 months',
              problemDetails: 'Pending resolution despite multiple visits.',
              sellerName: 'Apex Electronics Pvt Ltd',
              employerName: 'Apex Works',
              departmentName: 'District Social Welfare Office',
              amount: '15000',
            },
          },
        });
        assert.equal(populated.status, 200);
        assert.ok(populated.json.content.includes('Asha Devi'));
        assert.ok(populated.json.content.includes('Gomti Nagar, Lucknow'));
        assert.ok(populated.json.content.includes('REF-2026-991'));
        assert.ok(!populated.json.content.includes('[YOUR FULL NAME]'));
      });
    }
  } finally {
    await srv.close();
  }
});
