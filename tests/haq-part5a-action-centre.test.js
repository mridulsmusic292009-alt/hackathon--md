import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';
import { CASE_STATUSES, ActionCentreStore, hashOwnerToken } from '../backend/src/actionCentre/caseManager.js';
import { signGoogleSessionToken } from '../backend/src/routes/googleAuth.js';
import { prepareCitizenDraft } from '../backend/src/actionCentre/draftEngine.js';
import { discoverAndAssessSchemes } from '../backend/src/actionCentre/schemeAssistance.js';
import { discoverVerifiedAuthorities } from '../backend/src/actionCentre/authorityDiscovery.js';
import { createNotificationAdapter, validateAndCreateReminder } from '../backend/src/actionCentre/reminders.js';

const OWNER_A_TOKEN = 'synthetic-citizen-token-alpha-123456';
const OWNER_B_TOKEN = 'synthetic-citizen-token-bravo-654321';

test('Part 5A (1–8): Case Management, Multiple Cases/Issues, Action Plans, Manual Steps, Status Control, Checklists & Access Isolation', async () => {
  const store = new ActionCentreStore();
  const ownerA = hashOwnerToken(OWNER_A_TOKEN);
  const ownerB = hashOwnerToken(OWNER_B_TOKEN);

  assert.equal(CASE_STATUSES.length, 9);

  // 1 & 2 & 3. Create multiple cases, including multiple issues within a single case
  const case1 = store.createCase(ownerA, {
    title: 'UP Old Age Pension Stopped',
    problem_summary: 'Synthetic pension delay in Lucknow UP for 4 months.',
    tags: ['pension', 'uttar_pradesh'],
    issues: [
      { subject: 'schemes_benefits', title: 'Pension verification pending' },
      { subject: 'rti_transparency', title: 'File status RTI request' },
    ],
    jurisdiction: { level: 'state', state: 'Uttar Pradesh', district: 'Lucknow', jurisdiction_code: 'IN-UP-LKO' },
  });
  const case2 = store.createCase(ownerA, {
    title: 'Defective Appliance Refund',
    problem_summary: 'Synthetic consumer complaint against appliance seller.',
    tags: ['consumer_finance'],
  });

  assert.equal(store.listCases(ownerA).length, 2);
  assert.equal(case1.issues.length, 2);
  assert.equal(case1.status, 'not_started');
  assert.equal(case1.retention_policy, 'ephemeral_session_only');
  assert.equal(case1.sensitive_uploads_stored, false);
  assert.equal(case2.title, 'Defective Appliance Refund');

  // 4. Generate action plan directly from Part 4 guidance
  const guidance = await processCitizenGuidance({
    message: 'My old age pension in Lucknow Uttar Pradesh is stopped for 4 months',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  const planRes = store.createActionPlanFromGuidance(ownerA, case1.case_id, guidance);
  assert.ok(planRes.action_plan.length >= 1);
  assert.equal(planRes.externally_submitted, false);

  // 5 & 6. Manual step edit, completion & reopen — NEVER auto-resolves case or claims external submission
  const firstStepId = planRes.action_plan[0].step_id;
  const doneStep = store.updateActionStep(ownerA, case1.case_id, firstStepId, {
    completed: true,
    instructions: 'Check SSPY portal status and visit CSC with passbook.',
  });
  assert.equal(doneStep.step.completed, true);
  assert.equal(doneStep.step.externally_submitted, false);
  assert.equal(doneStep.case_status, 'not_started');

  const reopenedStep = store.updateActionStep(ownerA, case1.case_id, firstStepId, { completed: false });
  assert.equal(reopenedStep.step.completed, false);

  // Citizen explicitly controls case status
  const updatedCase = store.updateCase(ownerA, case1.case_id, { status: 'preparing_documents', user_notes: ['Visited CSC today'] });
  assert.equal(updatedCase.status, 'preparing_documents');

  // Cannot attach unverified step deadline without source_id
  assert.throws(
    () => store.updateActionStep(ownerA, case1.case_id, firstStepId, { verified_deadline: '2026-12-31' }),
    /deadline_source_id/i
  );

  // 7. Document checklist attachment, required vs optional, missing-doc query, block sensitive cred requests
  const checklist = store.attachChecklistToCase(ownerA, case1.case_id, {
    domains: ['schemes_benefits'],
    subIssues: ['pension_stopped'],
    language: 'en',
  });
  assert.ok(checklist.length >= 2);
  assert.equal(checklist[0].upload_supported, false);
  assert.equal(checklist[0].retention_policy, 'metadata_only_no_binary_storage');

  assert.throws(
    () => store.attachChecklistToCase(ownerA, case1.case_id, { customItems: [{ label: 'Share your OTP and ATM PIN' }] }),
    /Sensitive credential/i
  );

  const missingBefore = store.getMissingDocuments(ownerA, case1.case_id);
  assert.equal(missingBefore.missing_count, checklist.length);

  store.updateDocumentItem(ownerA, case1.case_id, checklist[0].doc_id, {
    status: 'available',
    user_note: 'Passbook copy ready for physical visit',
  });
  const missingAfter = store.getMissingDocuments(ownerA, case1.case_id);
  assert.equal(missingAfter.missing_count, checklist.length - 1);

  // 8. Access isolation: Owner B cannot access, modify, or delete Owner A's case or documents
  assert.equal(store.getCase(ownerB, case1.case_id), null);
  assert.equal(store.updateCase(ownerB, case1.case_id, { title: 'Hijacked' }), null);
  assert.equal(store.deleteCase(ownerB, case1.case_id), false);
  assert.equal(store.updateDocumentItem(ownerB, case1.case_id, checklist[0].doc_id, { status: 'missing' }), null);
});

test('Part 5A (9–16): Drafts, Missing Placeholders, Scheme Eligibility, Authorities, Reminders, Privacy & REST APIs', async () => {
  const store = new ActionCentreStore();
  const ownerA = hashOwnerToken(OWNER_A_TOKEN);
  const c = store.createCase(ownerA, {
    title: 'UP Pension & Scheme Review',
    problem_summary: 'Checking pension grievance draft and scheme eligibility.',
  });

  // 9 & 10. Draft generation + aliases + missing info placeholders + never auto-submitted
  const incompleteDraft = prepareCitizenDraft({
    draftType: 'rti_application',
    language: 'en',
    details: {},
    caseId: c.case_id,
    ownerKey: ownerA,
    store,
  });
  assert.equal(incompleteDraft.is_draft_only, true);
  assert.equal(incompleteDraft.submitted_externally, false);
  assert.equal(incompleteDraft.is_legal_advice, false);
  assert.ok(incompleteDraft.editable_placeholders.includes('[YOUR FULL NAME]'));
  assert.ok(incompleteDraft.missing_details.length >= 1);
  assert.ok(incompleteDraft.sources.length >= 1);
  assert.equal(store.getCase(ownerA, c.case_id).draft_references.length, 1);

  // 11. Government scheme assistance & honest eligibility outcomes
  const missingProfileScheme = discoverAndAssessSchemes({
    query: 'Uttar Pradesh widow old age pension SSPY',
    jurisdictionCodes: ['IN-UP', 'IN-CENTRAL'],
    citizenProfile: {},
    language: 'en',
  });
  assert.ok(missingProfileScheme.schemes.length >= 1);
  assert.equal(missingProfileScheme.schemes[0].eligibility_assessment.status, 'additional_information_required');
  assert.equal(missingProfileScheme.schemes[0].eligibility_assessment.guarantees_approval, false);

  const wrongStateScheme = discoverAndAssessSchemes({
    query: 'Uttar Pradesh SSPY Social Pension',
    jurisdictionCodes: ['IN-UP', 'IN-CENTRAL'],
    citizenProfile: { state: 'Maharashtra', age: 68 },
    language: 'en',
  });
  const upScheme = wrongStateScheme.schemes.find((s) => s.jurisdiction === 'IN-UP');
  assert.ok(upScheme);
  assert.equal(upScheme.eligibility_assessment.status, 'apparently_not_eligible');

  const potentialEligibleScheme = discoverAndAssessSchemes({
    query: 'Uttar Pradesh SSPY Social Pension',
    jurisdictionCodes: ['IN-UP', 'IN-CENTRAL'],
    citizenProfile: { state: 'Uttar Pradesh', citizen_category: 'senior_citizen', age: 68 },
    language: 'en',
  });
  const matchedUp = potentialEligibleScheme.schemes.find((s) => s.jurisdiction === 'IN-UP');
  assert.equal(matchedUp.eligibility_assessment.status, 'potentially_eligible');
  assert.equal(matchedUp.eligibility_assessment.guarantees_approval, false);

  // 12. Verified authority discovery (Central & UP verified; unverified states disclosed transparently)
  const upAuth = discoverVerifiedAuthorities({ state: 'uttar_pradesh', query: 'Jan Sunwai', language: 'en' });
  assert.equal(upAuth.jurisdiction_verified, true);
  assert.ok(upAuth.authorities.length >= 1);

  const biharAuth = discoverVerifiedAuthorities({ state: 'Bihar', language: 'en' });
  assert.equal(biharAuth.jurisdiction_verified, false);
  assert.ok(biharAuth.authorities.every((a) => a.jurisdiction_code === 'IN-CENTRAL'));

  // 13 & 14. Reminders creation + invalid date / unverified official deadline rejections
  const userRem = validateAndCreateReminder(
    ownerA,
    c.case_id,
    {
      reminder_type: 'citizen_follow_up',
      title: 'Check portal status myself',
      due_date: '2026-12-10',
    },
    store
  );
  assert.equal(userRem.is_official_deadline, false);
  assert.equal(userRem.authority_responded, false);

  assert.throws(
    () =>
      validateAndCreateReminder(
        ownerA,
        c.case_id,
        {
          reminder_type: 'verified_official_deadline',
          title: 'Appeal deadline',
          due_date: '2026-12-15',
        },
        store
      ),
    /verified source_id/i
  );

  assert.throws(
    () =>
      validateAndCreateReminder(
        ownerA,
        c.case_id,
        {
          reminder_type: 'citizen_follow_up',
          title: 'Bad calendar date',
          due_date: '2026-02-30',
        },
        store
      ),
    /Invalid due_date/i
  );

  const notifAdapter = createNotificationAdapter();
  const notifRes = await notifAdapter.deliver({ reminder: userRem, externalOptIn: false });
  assert.equal(notifRes.delivered_externally, false);
  assert.equal(notifRes.channel, 'in_app');

  // 15 & 16. Privacy / access control & REST API E2E on /api/v1/action-centre/*
  const prevSecret = process.env.AUTH_SESSION_SECRET;
  process.env.AUTH_SESSION_SECRET = 'haq-part5a-test-secret-0123456789';
  const ownerACookie = `haq_session=${encodeURIComponent(
    signGoogleSessionToken(
      { sub: 'part5a-owner-a', email: 'a@example.in', name: 'Owner A', exp: Date.now() + 60_000 },
      process.env.AUTH_SESSION_SECRET
    )
  )}`;
  const ownerBCookie = `haq_session=${encodeURIComponent(
    signGoogleSessionToken(
      { sub: 'part5a-owner-b', email: 'b@example.in', name: 'Owner B', exp: Date.now() + 60_000 },
      process.env.AUTH_SESSION_SECRET
    )
  )}`;

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Missing Google session or x-citizen-token-only rejected with 401
    const unauth = await fetch(`${baseUrl}/api/v1/action-centre/cases`);
    assert.equal(unauth.status, 401);

    const legacyTokenOnly = await fetch(`${baseUrl}/api/v1/action-centre/cases`, {
      headers: { 'x-citizen-token': OWNER_A_TOKEN },
    });
    assert.equal(legacyTokenOnly.status, 401);

    // Owner A creates case via Google session cookie
    const createHttp = await fetch(`${baseUrl}/api/v1/action-centre/cases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerACookie },
      body: JSON.stringify({
        title: 'Synthetic Wage Claim Case',
        problem_summary: 'Employer withheld synthetic salary in Lucknow.',
      }),
    });
    assert.equal(createHttp.status, 201);
    const createdJson = await createHttp.json();
    assert.equal(createdJson.case.owner_key, undefined);
    const httpCaseId = createdJson.case.case_id;

    // Owner B gets 404 on Owner A's case
    const crossRead = await fetch(`${baseUrl}/api/v1/action-centre/cases/${httpCaseId}`, {
      headers: { Cookie: ownerBCookie },
    });
    assert.equal(crossRead.status, 404);

    // Owner A safely deletes case
    const delHttp = await fetch(`${baseUrl}/api/v1/action-centre/cases/${httpCaseId}`, {
      method: 'DELETE',
      headers: { Cookie: ownerACookie },
    });
    assert.equal(delHttp.status, 200);

    const afterDel = await fetch(`${baseUrl}/api/v1/action-centre/cases/${httpCaseId}`, {
      headers: { Cookie: ownerACookie },
    });
    assert.equal(afterDel.status, 404);

    // Public authority & scheme routes work
    const authRes = await fetch(`${baseUrl}/api/v1/action-centre/authorities?state=uttar_pradesh`);
    assert.equal(authRes.status, 200);
    const authJson = await authRes.json();
    assert.equal(authJson.jurisdiction_verified, true);
  } finally {
    await new Promise((r) => server.close(r));
    if (prevSecret === undefined) delete process.env.AUTH_SESSION_SECRET;
    else process.env.AUTH_SESSION_SECRET = prevSecret;
  }
});
