import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';
import {
  STATE_COVERAGE_STATUSES,
  StateExpansionRegistry,
  buildJurisdictionIdentifier,
  resolveOverlappingJurisdictions,
} from '../backend/src/expansion/indiaJurisdictions.js';
import { KnowledgeMaintenanceEngine } from '../backend/src/expansion/knowledgeMaintenance.js';
import { CollectionStorage } from '../backend/src/collection/storage.js';
import {
  SUPPORTED_LANGUAGES,
  detectIndianLanguage,
  evaluateMultilingualSupport,
  translateQueryForRetrieval,
} from '../backend/src/expansion/multilingualEngine.js';
import { buildLowBandwidthResponse, createSpeechOrchestrator } from '../backend/src/expansion/voiceAndBandwidth.js';
import { runSystemWideEvaluation } from '../backend/src/expansion/systemEvaluator.js';

test('Part 6A (A): All-India Jurisdiction Registry, State Expansion Non-Auto-Verification, Maintenance & Auditable Reverification', async () => {
  assert.equal(STATE_COVERAGE_STATUSES.length, 8);

  const id = buildJurisdictionIdentifier({ stateCode: 'in-mh', districtCode: 'pun', localTier: 'municipal' });
  assert.equal(id, 'IN-MH-PUN:municipal');
  assert.deepEqual(resolveOverlappingJurisdictions(id), ['IN-MH-PUN:municipal', 'IN-MH-PUN', 'IN-MH', 'IN-CENTRAL']);

  const registry = new StateExpansionRegistry();
  const report = registry.getAllIndiaCoverageReport();
  assert.equal(report.total_tracked_jurisdictions, 37);
  assert.equal(report.pan_india_fully_verified, false);
  assert.ok(report.verified_jurisdiction_codes.includes('IN-CENTRAL'));
  assert.ok(report.verified_jurisdiction_codes.includes('IN-UP'));
  assert.equal(registry.assessStateCoverage('IN-BR').status, 'sources_identified');

  // Registering a new state package must NOT auto-mark verified
  const pkg = registry.registerStatePackage({
    jurisdiction_code: 'IN-MH',
    state_name: 'Maharashtra',
    official_sources: [
      { source_id: 'MH-SRC-1', title: 'Aaple Sarkar Citizen Portal', official_url: 'https://aaplesarkar.mahaonline.gov.in/' },
    ],
    departments: ['Social Justice Department'],
  });
  assert.equal(pkg.verification_status, 'awaiting_verification');
  assert.equal(pkg.coverage_status, 'awaiting_verification');

  // Pluggable state-specific knowledge provider
  const regProv = registry.registerStateProvider('IN-MH', {
    id: 'mh_state_provider_test',
    name: 'Maharashtra Test State Provider',
    collectionType: 'state_custom',
    supports: () => false,
    async retrieve() {
      return { provider_id: 'mh_state_provider_test', collection_name: 'MH', ok: true, error: null, sources: [] };
    },
  });
  assert.equal(regProv.provider_id, 'mh_state_provider_test');

  // Knowledge Maintenance: version diff + changed_webpage_not_auto_law_change + review queue audit
  const colStore = new CollectionStorage();
  const src = colStore.getSource('COL-UP-LKO-NIC');
  await colStore.saveVersionedDocument(
    {
      document_id: 'DOC-MAINT-1',
      source_id: src.source_id,
      original_url: 'https://lucknow.nic.in/maint-notice',
      document_title: 'Lucknow Revenue Notice',
      issuing_authority: src.issuing_authority,
      document_type: 'notification',
      publication_date: '2026-01-01',
      effective_date: '2026-02-01',
      expiry_date: null,
      retrieved_at: new Date().toISOString(),
      last_modified_at: null,
      document_version: 1,
      content_hash: 'hash-v1',
      language: 'en',
      jurisdiction_code: 'IN-UP-LKO',
      subject_tags: ['district_services'],
      extraction_status: 'extracted',
      supersession_status: 'current',
      verification_status: 'awaiting_review',
      content_text: 'Initial revenue camp schedule in Zone 1.',
    },
    src
  );
  await colStore.saveVersionedDocument(
    {
      document_id: 'DOC-MAINT-1',
      source_id: src.source_id,
      original_url: 'https://lucknow.nic.in/maint-notice',
      document_title: 'Lucknow Revenue Notice',
      issuing_authority: src.issuing_authority,
      document_type: 'notification',
      publication_date: '2026-01-01',
      effective_date: '2026-02-01',
      expiry_date: null,
      retrieved_at: new Date().toISOString(),
      last_modified_at: null,
      document_version: 2,
      content_hash: 'hash-v2',
      language: 'en',
      jurisdiction_code: 'IN-UP-LKO',
      subject_tags: ['district_services'],
      extraction_status: 'extracted',
      supersession_status: 'possible_amendment',
      verification_status: 'awaiting_review',
      content_text: 'Updated webpage header and Zone 2 revenue camp dates.',
    },
    src
  );

  const maint = new KnowledgeMaintenanceEngine({ storage: colStore });
  const cmp = maint.compareDocumentVersions('DOC-MAINT-1');
  assert.equal(cmp.current_version, 2);
  assert.equal(cmp.prior_version, 1);
  assert.equal(cmp.changed_webpage_not_auto_law_change, true);
  assert.equal(cmp.publication_date, '2026-01-01');
  assert.equal(cmp.effective_date, '2026-02-01');

  const rev = maint.enqueueForReview({ document_id: 'DOC-MAINT-1', source_id: src.source_id, reason: 'Verify Zone 2 change' });
  const audit = maint.submitReverification({ review_id: rev.review_id, reviewer_id: 'legal_editor', decision: 'confirmed_current', notes: 'Confirmed minor text edit' });
  assert.equal(audit.decision, 'confirmed_current');
  assert.equal(maint.getMaintenanceDashboard().update_history.length, 1);
});

test('Part 6A (B): Multilingual Support, Modular BHASHINI/Typed Fallback, Low-Bandwidth Mode, 24-Scenario Eval & REST Endpoints', async () => {
  assert.ok(SUPPORTED_LANGUAGES.length >= 10);
  assert.equal(detectIndianLanguage('আমার পেনশন সাহায্য').code, 'bn');
  assert.equal(detectIndianLanguage('எனது சம்பளம்').code, 'ta');
  assert.equal(detectIndianLanguage('माझी पगार थकली आहे').code, 'mr');

  const translated = translateQueryForRetrieval('எனது சம்பளம் நுகர்வோர் புகார்', 'ta');
  assert.equal(translated.source_title_preserved, true);
  assert.ok(translated.retrieval_query.includes('salary'));

  const multiEval = evaluateMultilingualSupport();
  assert.ok(multiEval.benchmark_results.every((r) => r.retrieval_hits > 0 && r.citation_preserved));

  // Modular Speech Orchestrator with failing BHASHINI -> clean typed fallback, zero stored audio
  const failingSpeech = createSpeechOrchestrator({
    bhashiniAdapter: async () => {
      throw new Error('BHASHINI ULCA timeout');
    },
  });
  const failVoice = await failingSpeech.transcribe({ audioBase64: 'ZmFrZQ==', language: 'hi' });
  assert.equal(failVoice.ok, false);
  assert.equal(failVoice.fallback_mode, 'typed_input');
  assert.equal(failVoice.voice_recording_stored, false);

  const mockSpeech = createSpeechOrchestrator({
    bhashiniAdapter: async () => ({ text: 'मेरा वेतन नहीं मिला' }),
  });
  const okVoice = await mockSpeech.transcribe({ audioBase64: 'ZmFrZQ==', language: 'hi' });
  assert.equal(okVoice.ok, true);
  assert.equal(okVoice.adapter_used, 'bhashini_ulca_adapter');
  assert.equal(okVoice.voice_recording_stored, false);

  const lb = buildLowBandwidthResponse([{ id: '1', content_en: 'a'.repeat(400), passages: [1, 2] }], {
    page: 1,
    pageSize: 5,
    compact: true,
    isPrivate: false,
  });
  assert.equal(lb.cache_policy, 'public_safe_only');
  assert.equal(lb.items[0].passages, undefined);
  assert.ok(lb.items[0].content_en.length <= 220);

  // Full 24-scenario integrated system evaluation
  const sysEval = await runSystemWideEvaluation();
  assert.equal(sysEval.total_checks, 24);
  assert.equal(sysEval.failed_count, 0);
  assert.ok(sysEval.performance.mean_latency_ms >= 0);

  // REST HTTP endpoints under /api/v1/expansion/*
  const prevToken = process.env.HAQ_ADMIN_TOKEN;
  process.env.HAQ_ADMIN_TOKEN = 'test-part6-admin-token-2026';
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const covRes = await fetch(`${baseUrl}/api/v1/expansion/coverage`);
    assert.equal(covRes.status, 200);
    assert.match(covRes.headers.get('cache-control') || '', /public/);
    const covJson = await covRes.json();
    assert.equal(covJson.total_tracked_jurisdictions, 37);
    assert.equal(covJson.pan_india_fully_verified, false);

    const jurRes = await fetch(`${baseUrl}/api/v1/expansion/jurisdictions?page=1&page_size=5&compact=true`);
    assert.equal(jurRes.status, 200);
    const jurJson = await jurRes.json();
    assert.equal(jurJson.items.length, 5);
    assert.equal(jurJson.low_bandwidth_mode, true);

    const voiceRes = await fetch(`${baseUrl}/api/v1/expansion/voice/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audio_base64: '', language: 'hi' }),
    });
    assert.equal(voiceRes.status, 200);
    assert.match(voiceRes.headers.get('cache-control') || '', /no-store/);

    // Admin routes reject without token
    const unauthMaint = await fetch(`${baseUrl}/api/v1/expansion/maintenance`);
    assert.equal(unauthMaint.status, 401);

    const authMaint = await fetch(`${baseUrl}/api/v1/expansion/maintenance`, {
      headers: { 'x-admin-token': 'test-part6-admin-token-2026' },
    });
    assert.equal(authMaint.status, 200);
  } finally {
    await new Promise((r) => server.close(r));
    if (prevToken === undefined) delete process.env.HAQ_ADMIN_TOKEN;
    else process.env.HAQ_ADMIN_TOKEN = prevToken;
  }
});
