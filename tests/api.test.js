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
