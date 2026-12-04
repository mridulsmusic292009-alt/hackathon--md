import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';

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

test('Express REST API endpoints (/health, /guide, /draft, /directory) work end-to-end without leaking secrets', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.privacy_policy.stores_citizen_conversations, false);
    assert.equal(health.privacy_policy.gemini_server_storage, false);
    assert.ok(!JSON.stringify(health).includes('GEMINI_API_KEY'));

    const guideRes = await fetch(`${baseUrl}/api/v1/guide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Meri pension 6 mahine se ruki hai Lucknow mein',
        language: 'hi',
        jurisdiction_hint: { state: 'uttar_pradesh', district: 'Lucknow' },
      }),
    });
    assert.equal(guideRes.status, 200);
    const guide = await guideRes.json();
    assert.equal(guide.status, 'guidance_ready');
    assert.ok(guide.workflow_steps.length >= 2);
    assert.ok(guide.sources.length >= 2);

    const draftRes = await fetch(`${baseUrl}/api/v1/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draft_type: 'consumer_complaint_nch',
        language: 'en',
        details: { problemDetails: 'Defective mobile phone bought locally' },
      }),
    });
    assert.equal(draftRes.status, 200);
    const draft = await draftRes.json();
    assert.ok(draft.content.includes('[YOUR FULL NAME]'));

    const dirRes = await fetch(`${baseUrl}/api/v1/directory?state=uttar_pradesh&emergency=true`);
    assert.equal(dirRes.status, 200);
    const dir = await dirRes.json();
    assert.equal(dir.jurisdiction_verified, true);
    assert.ok(dir.contacts.some((c) => c.phone_number === '112'));
    assert.ok(dir.contacts.some((c) => c.phone_number === '1090'));
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('Google OAuth web session routes (/api/v1/auth/*) handle 503 unconfigured, 302 OAuth start, logout, and Action Centre cookie auth', async () => {
  const { signGoogleSessionToken } = await import('../backend/src/routes/googleAuth.js');
  const prevId = process.env.GOOGLE_CLIENT_ID;
  const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
  const prevSession = process.env.AUTH_SESSION_SECRET;
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  process.env.AUTH_SESSION_SECRET = 'test-oauth-session-secret-0123456789';

  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    const meBefore = await fetch(`${baseUrl}/api/v1/auth/me`);
    assert.equal(meBefore.status, 200);
    const meBeforeJson = await meBefore.json();
    assert.equal(meBeforeJson.authenticated, false);
    assert.equal(meBeforeJson.googleConfigured, false);

    const startUnconfigured = await fetch(`${baseUrl}/api/v1/auth/google/start`, { redirect: 'manual' });
    assert.equal(startUnconfigured.status, 503);

    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
    process.env.GOOGLE_CLIENT_SECRET = 'test-google-client-secret';

    const meConfigured = await fetch(`${baseUrl}/api/v1/auth/me`);
    const meConfiguredJson = await meConfigured.json();
    assert.equal(meConfiguredJson.googleConfigured, true);

    const startConfigured = await fetch(
      `${baseUrl}/api/v1/auth/google/start?return_to=/cases&mode=popup`,
      { redirect: 'manual' },
    );
    assert.equal(startConfigured.status, 302);
    const location = startConfigured.headers.get('location') || '';
    assert.match(location, /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth/);
    assert.match(startConfigured.headers.get('set-cookie') || '', /haq_oauth_state=/);

    const sessionToken = signGoogleSessionToken(
      {
        sub: 'google-sub-test-99',
        email: 'citizen@example.in',
        name: 'Citizen Test',
        exp: Date.now() + 60_000,
      },
      process.env.AUTH_SESSION_SECRET,
    );
    const cookieHeader = `haq_session=${encodeURIComponent(sessionToken)}`;

    const meAuthed = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Cookie: cookieHeader },
    });
    const meAuthedJson = await meAuthed.json();
    assert.equal(meAuthedJson.authenticated, true);
    assert.equal(meAuthedJson.user?.sub, 'google-sub-test-99');

    const caseCreateRes = await fetch(`${baseUrl}/api/v1/action-centre/cases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ title: 'Cookie Case', problem_summary: 'Created via Google cookie' }),
    });
    assert.equal(caseCreateRes.status, 201);
    const createdPayload = await caseCreateRes.json();
    const createdCaseId = createdPayload.case.case_id;

    // Legacy x-citizen-token without haq_session is rejected (401 GOOGLE_AUTH_REQUIRED)
    const tokenOnlyRes = await fetch(`${baseUrl}/api/v1/action-centre/cases`, {
      headers: { 'x-citizen-token': 'synthetic-citizen-token-alpha-123456' },
    });
    assert.equal(tokenOnlyRes.status, 401);
    const tokenOnlyJson = await tokenOnlyRes.json();
    assert.equal(tokenOnlyJson.code, 'GOOGLE_AUTH_REQUIRED');

    // Tampered and expired haq_session cookies are rejected with 401
    const tamperedRes = await fetch(`${baseUrl}/api/v1/action-centre/cases`, {
      headers: { Cookie: `${cookieHeader}tampered` },
    });
    assert.equal(tamperedRes.status, 401);

    const expiredToken = signGoogleSessionToken(
      { sub: 'google-sub-test-99', exp: Date.now() - 10_000 },
      process.env.AUTH_SESSION_SECRET,
    );
    const expiredRes = await fetch(`${baseUrl}/api/v1/action-centre/cases`, {
      headers: { Cookie: `haq_session=${encodeURIComponent(expiredToken)}` },
    });
    assert.equal(expiredRes.status, 401);

    // Cross-origin CSRF protection blocks mutating requests (403 CSRF_ORIGIN_MISMATCH)
    const csrfCaseRes = await fetch(`${baseUrl}/api/v1/action-centre/cases`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ title: 'Evil CSRF', problem_summary: 'Should be blocked' }),
    });
    assert.equal(csrfCaseRes.status, 403);
    assert.equal((await csrfCaseRes.json()).code, 'CSRF_ORIGIN_MISMATCH');

    const csrfLogoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: 'https://evil.example' },
    });
    assert.equal(csrfLogoutRes.status, 403);

    // Cross-user isolation & idempotent guest sync with collision safety
    const userBToken = signGoogleSessionToken(
      { sub: 'google-sub-test-100', email: 'other@example.in', name: 'Other Citizen', exp: Date.now() + 60_000 },
      process.env.AUTH_SESSION_SECRET,
    );
    const userBCookie = `haq_session=${encodeURIComponent(userBToken)}`;
    const crossGet = await fetch(`${baseUrl}/api/v1/action-centre/cases/${createdCaseId}`, {
      headers: { Cookie: userBCookie },
    });
    assert.equal(crossGet.status, 404);

    const syncFirst = await fetch(`${baseUrl}/api/v1/action-centre/cases/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        cases: [
          {
            client_case_id: 'guest-local-1',
            title: 'Guest Wage Complaint',
            problem_summary: 'Pending overtime dues from contractor',
          },
        ],
      }),
    });
    assert.equal(syncFirst.status, 200);
    const syncFirstJson = await syncFirst.json();
    assert.equal(syncFirstJson.synced_count, 1);
    assert.equal(syncFirstJson.skipped_count, 0);

    // Repeating same guest sync is idempotent (no duplicate created)
    const syncRepeat = await fetch(`${baseUrl}/api/v1/action-centre/cases/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({
        cases: [
          {
            client_case_id: 'guest-local-1',
            title: 'Guest Wage Complaint',
            problem_summary: 'Pending overtime dues from contractor',
          },
        ],
      }),
    });
    assert.equal(syncRepeat.status, 200);
    const syncRepeatJson = await syncRepeat.json();
    assert.equal(syncRepeatJson.synced_count, 0);
    assert.equal(syncRepeatJson.skipped_count, 1);

    // Different user syncing the same client_case_id creates an isolated record
    const syncUserB = await fetch(`${baseUrl}/api/v1/action-centre/cases/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userBCookie },
      body: JSON.stringify({
        cases: [
          {
            client_case_id: 'guest-local-1',
            title: 'User B Local Case',
            problem_summary: 'Independent complaint by user B',
          },
        ],
      }),
    });
    assert.equal(syncUserB.status, 200);
    const syncUserBJson = await syncUserB.json();
    assert.equal(syncUserBJson.synced_count, 1);
    assert.notEqual(syncUserBJson.results[0].case_id, syncFirstJson.results[0].case_id);

    // Public routes continue working without auth
    const healthPublic = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthPublic.status, 200);
    const draftPublic = await fetch(`${baseUrl}/api/v1/action-centre/drafts/prepare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ draft_type: 'rti_application', language: 'en' }),
    });
    assert.equal(draftPublic.status, 200);

    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(logoutRes.status, 200);
    assert.match(logoutRes.headers.get('set-cookie') || '', /Max-Age=0/);
  } finally {
    await new Promise((r) => server.close(r));
    if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevId;
    if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    if (prevSession === undefined) delete process.env.AUTH_SESSION_SECRET;
    else process.env.AUTH_SESSION_SECRET = prevSession;
  }
});
