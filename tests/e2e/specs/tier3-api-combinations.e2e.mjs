import test from 'node:test';
import assert from 'node:assert/strict';
import { startE2EServer, requestJson } from '../helpers/server.mjs';

test('Tier 3 API — Cross-Feature Pairwise Workflows', async (t) => {
  const srv = await startE2EServer();
  try {
    await t.test('T3-PAIR-1: Guide -> Checklist -> Draft referential consistency for multi-issue employment UP', async () => {
      const guide = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'My employer has not paid salary for 3 months and threatened to terminate me in Lucknow',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
          intake_context: {
            started_when: '3 months ago',
            department_or_party: 'Sunrise Logistics',
            already_applied: 'no',
            written_response: 'no',
          },
        },
      });
      assert.equal(guide.status, 200);
      assert.equal(guide.json.status, 'guidance_ready');
      assert.ok(guide.json.draft_capability.available);
      assert.ok(guide.json.draft_capability.draft_types.includes('labour_unpaid_wages_complaint'));

      const domains = Array.from(
        new Set(guide.json.detected_issues.map((i) => i.domain).filter(Boolean))
      );
      const subIssues = guide.json.detected_issues.map((i) => i.sub_issue).filter(Boolean);
      const chkBody = {
        ...(domains.length ? { domains } : {}),
        ...(subIssues.length ? { sub_issues: subIssues } : {}),
        language: 'en',
      };

      const chk = await requestJson(srv.baseUrl, '/api/v1/checklist', {
        method: 'POST',
        body: chkBody,
      });
      assert.equal(chk.status, 200);
      assert.ok(Array.isArray(chk.json.items) && chk.json.items.length > 0);
      const chkIds = new Set(chk.json.items.map((i) => i.id));
      if (subIssues.length > 0) {
        for (const gDoc of guide.json.document_checklist) {
          assert.ok(chkIds.has(gDoc.id), `Guide checklist item ${gDoc.id} missing in /checklist`);
        }
      } else {
        assert.equal(guide.json.mode, 'gemini_live');
        assert.ok(domains.length > 0, 'Expected detected_issues domains in gemini_live response');
        if (domains.includes('employment_labour')) {
          assert.ok(chkIds.has('chk-salary-proof'), 'Expected employment_labour domain checklist item');
        }
        const guideDocIds = new Set(guide.json.document_checklist.map((d) => d.id));
        assert.ok(
          chk.json.items.some((i) => guideDocIds.has(i.id)),
          'Expected domain checklist items to overlap with guide.document_checklist'
        );
      }

      const draft = await requestJson(srv.baseUrl, '/api/v1/draft', {
        method: 'POST',
        body: {
          draft_type: 'labour_unpaid_wages_complaint',
          language: 'en',
          details: { employerName: 'Sunrise Logistics', amount: '45000' },
        },
      });
      assert.equal(draft.status, 200);
      assert.equal(draft.json.is_draft_only, true);
      assert.ok(draft.json.content.includes('Sunrise Logistics'));
      const guideSrcIds = new Set(guide.json.sources.map((s) => s.id));
      assert.ok(draft.json.source_ids.some((id) => guideSrcIds.has(id)));
    });

    await t.test('T3-PAIR-2: Clarification -> UP Resolution -> Translate to Hindi preserving sources', async () => {
      const turn1 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'My pension stopped for 6 months', language: 'en' },
      });
      assert.equal(turn1.status, 200);
      assert.equal(turn1.json.status, 'needs_clarification');
      const upOption = turn1.json.clarifying_question.quick_options[0];
      assert.ok(upOption);

      const turn2 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: upOption,
          language: 'en',
          session_context: [
            { role: 'user', text: 'My pension stopped for 6 months' },
            { role: 'assistant', text: turn1.json.clarifying_question.question },
          ],
        },
      });
      assert.equal(turn2.status, 200);
      assert.equal(turn2.json.status, 'guidance_ready');
      assert.equal(turn2.json.jurisdiction.state, 'uttar_pradesh');
      assert.ok(turn2.json.draft_capability.draft_types.includes('up_pension_grievance'));

      const turn3 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: upOption,
          language: 'hi',
          action_intent: 'translate',
          session_context: [
            { role: 'user', text: 'My pension stopped for 6 months' },
            { role: 'assistant', text: turn1.json.clarifying_question.question },
          ],
        },
      });
      assert.equal(turn3.status, 200);
      assert.equal(turn3.json.language, 'hi');
      assert.match(turn3.json.problem_summary + turn3.json.what_to_do_first, /[\u0900-\u097F]/);
      if (turn3.json.mode === 'gemini_live') {
        assert.ok(turn3.json.sources.some((s) => s.jurisdiction.startsWith('IN-UP')));
      } else {
        assert.ok(turn3.json.sources.some((s) => s.id === 'SRC-UP-SSPY-PENSION-01'));
      }
    });

    await t.test('T3-PAIR-3: Clarification -> Outside-UP Unverified -> Directory Central Fallback consistency', async () => {
      const turn1 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'Meri pension ruk gayi hai', language: 'hi' },
      });
      assert.equal(turn1.status, 200);
      assert.equal(turn1.json.status, 'needs_clarification');
      const otherOption = turn1.json.clarifying_question.quick_options[2];

      const turn2 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: otherOption,
          language: 'hi',
          session_context: [
            { role: 'user', text: 'Meri pension ruk gayi hai' },
            { role: 'assistant', text: turn1.json.clarifying_question.question },
          ],
        },
      });
      assert.equal(turn2.status, 200);
      assert.equal(turn2.json.status, 'unverified_jurisdiction');
      assert.equal(turn2.json.jurisdiction.verified, false);
      assert.ok(turn2.json.contacts.every((c) => c.jurisdiction_code === 'IN-CENTRAL'));

      const dir = await requestJson(srv.baseUrl, '/api/v1/directory?state=bihar');
      assert.equal(dir.status, 200);
      assert.equal(dir.json.jurisdiction_verified, false);
      assert.ok(dir.json.contacts.every((c) => c.jurisdiction_code === 'IN-CENTRAL'));
    });

    await t.test('T3-PAIR-3B: English Clarification quick_options[1] (Central) & quick_options[2] (Outside-UP)', async () => {
      const turn1 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: 'My pension stopped for 6 months', language: 'en' },
      });
      assert.equal(turn1.status, 200);
      assert.equal(turn1.json.status, 'needs_clarification');
      const centralOption = turn1.json.clarifying_question.quick_options[1];
      const otherOption = turn1.json.clarifying_question.quick_options[2];
      assert.ok(centralOption && otherOption);

      const baseSession = [
        { role: 'user', text: 'My pension stopped for 6 months' },
        { role: 'assistant', text: turn1.json.clarifying_question.question },
      ];

      const centralRes = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: centralOption, language: 'en', session_context: baseSession },
      });
      assert.equal(centralRes.status, 200);
      assert.equal(centralRes.json.status, 'guidance_ready');
      assert.equal(centralRes.json.jurisdiction.level, 'central');
      assert.equal(centralRes.json.jurisdiction.verified, true);
      assert.ok(centralRes.json.contacts.every((c) => c.jurisdiction_code === 'IN-CENTRAL'));

      const otherRes = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: { message: otherOption, language: 'en', session_context: baseSession },
      });
      assert.equal(otherRes.status, 200);
      assert.equal(otherRes.json.status, 'unverified_jurisdiction');
      assert.equal(otherRes.json.jurisdiction.verified, false);
      assert.ok(otherRes.json.contacts.every((c) => c.jurisdiction_code === 'IN-CENTRAL'));
    });

    await t.test('T3-PAIR-4: Guide sources referential integrity against GET /api/v1/sources', async () => {
      const guide = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'UPI fraud 5000 rupees and shopkeeper sold defective phone in Lucknow',
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
        },
      });
      assert.equal(guide.status, 200);
      assert.ok(guide.json.sources.length >= 2);
      for (const src of guide.json.sources.slice(0, 5)) {
        const lookup = await requestJson(srv.baseUrl, `/api/v1/sources?q=${encodeURIComponent(src.id)}`);
        assert.equal(lookup.status, 200);
        assert.ok(lookup.json.total >= 1, `Source ${src.id} not found in /sources`);
        const matched = lookup.json.sources.find((s) => s.id === src.id);
        assert.ok(matched);
        assert.equal(matched.official_url, src.official_url);
        assert.equal(matched.amendment_status, 'in_force');
      }
    });

    await t.test('T3-PAIR-5: Emergency -> Bypass + PII Redaction -> Follow-up Quick Action safety_strip persistence', async () => {
      const msg = 'My name is Sunita Verma, phone 9876543210, my husband is beating me right now in Lucknow';
      const t1 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: msg,
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
        },
      });
      assert.equal(t1.status, 200);
      assert.equal(t1.json.status, 'emergency');

      const t2 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: msg,
          language: 'en',
          jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
          bypass_emergency_card: true,
        },
      });
      assert.equal(t2.status, 200);
      assert.equal(t2.json.status, 'guidance_ready');
      assert.equal(t2.json.urgency, 'urgent');
      assert.ok(t2.json.safety_strip);
      assert.equal(t2.json.pii_redacted, true);
      assert.ok(t2.json.redacted_pii_types.includes('phone'));
      assert.ok(t2.json.redacted_pii_types.includes('person_name'));

      const t3 = await requestJson(srv.baseUrl, '/api/v1/guide', {
        method: 'POST',
        body: {
          message: 'Give me a quick action plan',
          language: 'en',
          action_intent: 'summarize',
          response_mode: 'quick_action',
          jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
          session_context: [
            { role: 'user', text: msg },
            { role: 'assistant', text: t2.json.problem_summary },
          ],
        },
      });
      assert.equal(t3.status, 200);
      assert.equal(t3.json.response_mode, 'quick_action');
      assert.equal(t3.json.urgency, 'urgent');
      assert.ok(t3.json.safety_strip);
    });

    await t.test('T3-PAIR-6: Cross-registry count consistency (Health == Domains == Sources == Directory)', async () => {
      const [h, d, s, dir] = await Promise.all([
        requestJson(srv.baseUrl, '/api/v1/health'),
        requestJson(srv.baseUrl, '/api/v1/domains'),
        requestJson(srv.baseUrl, '/api/v1/sources'),
        requestJson(srv.baseUrl, '/api/v1/directory?state=all'),
      ]);
      assert.equal(h.json.domains_count, d.json.domains.length);
      assert.equal(h.json.sources_count, s.json.total);
      assert.equal(h.json.directory_count, dir.json.total);
    });
  } finally {
    await srv.close();
  }
});
