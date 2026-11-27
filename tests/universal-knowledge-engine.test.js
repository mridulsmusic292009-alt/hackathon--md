import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';
import { computeVerificationSummary } from '../backend/src/workflows/verification.js';
import {
  getAllIndiaJurisdictions,
  getUniversalRegistryEntries,
  getUniversalSourceById,
  removeRuntimeSourceForTests,
} from '../backend/src/knowledge/registry.js';
import {
  clearRobotsCache,
  ingestDownloadableDocument,
  ingestManualSource,
  ingestPermittedWebPage,
  isApprovedOfficialUrl,
  runScheduledSyncCycle,
} from '../backend/src/knowledge/ingestion.js';
import { discoverExternalOfficialSources } from '../backend/src/knowledge/discovery.js';
import { retrieveUniversalKnowledge } from '../backend/src/knowledge/retriever.js';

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

test('Suite 1: Universal Source Registry validates all 16 Section 3 metadata fields across 67+ sources', () => {
  const all = getUniversalRegistryEntries({ includeHistorical: true, includeUnverified: true });
  assert.ok(all.length >= 67, `Expected >= 67 registry records, got ${all.length}`);

  for (const s of all) {
    assert.ok(s.source_id);
    assert.ok(s.source_name);
    assert.ok(s.official_url.startsWith('https://'));
    assert.ok(s.issuing_authority);
    assert.ok(['central', 'state', 'ut', 'district', 'local', 'court_tribunal'].includes(s.government_level));
    assert.ok(Array.isArray(s.subjects) && s.subjects.length >= 1);
    assert.ok(s.doc_type);
    assert.ok(s.last_checked_at);
    assert.ok(s.last_updated_at);
    assert.ok(s.authority_level);
    assert.ok(s.verification_status);
    assert.ok(s.retrieval_status);
    assert.ok(s.document_version);
    assert.ok(s.active_status);
  }

  // Runtime manual registration MUST default to ingested_unverified
  const testId = 'SRC-TEST-MANUAL-UNVERIFIED-1';
  try {
    const reg = ingestManualSource({
      source_id: testId,
      source_name: 'Test Central Circular on Citizen Charters',
      official_url: 'https://darpg.gov.in/test-charter',
      issuing_authority: 'DARPG',
      government_level: 'central',
      jurisdiction_code: 'IN-CENTRAL',
      subjects: ['public_services'],
      doc_type: 'circular',
      content_en: 'Citizen charter timelines for grievance redressal across Central ministries.',
    });
    assert.equal(reg.action, 'created');
    assert.equal(reg.source.verification_status, 'ingested_unverified');
  } finally {
    removeRuntimeSourceForTests(testId);
  }
});

test('Suite 2: Open-ended citizen problems resolve dynamically without topic-pack refusal', async () => {
  const cases = [
    {
      msg: 'My landlord is refusing to return my security deposit after I vacated the flat',
      expectedSource: 'SRC-UNI-TENANCY-SECURITY-DEPOSIT',
    },
    {
      msg: 'I received a show-cause notice from the Income Tax department regarding TDS mismatch',
      expectedSource: 'SRC-UNI-INCOME-TAX-GRIEVANCE',
    },
    {
      msg: 'I need to understand a property sale deed versus a power of attorney document',
      expectedSource: 'SRC-UNI-PROPERTY-DOCUMENTS',
    },
    {
      msg: 'I want to know how to file an RTI application for my pending government file',
      expectedSource: 'SRC-CEN-RTI-2005-S6',
    },
    {
      msg: 'A cheque given by a buyer bounced at the bank due to insufficient funds',
      expectedSource: 'SRC-UNI-CHEQUE-BOUNCE-NI138',
    },
    {
      msg: 'Gram Panchayat secretary is not repairing the village drain despite complaints',
      expectedSource: 'SRC-UNI-PANCHAYAT-RURAL',
    },
  ];

  for (const c of cases) {
    const res = await processCitizenGuidance({
      message: c.msg,
      language: 'en',
      jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
    });
    assert.equal(res.status, 'guidance_ready', `Expected guidance_ready for "${c.msg}"`);
    assert.ok(res.sources.some((s) => s.id === c.expectedSource), `Expected ${c.expectedSource} for "${c.msg}"`);
    assert.ok(Array.isArray(res.retrieved_passages) && res.retrieved_passages.length >= 1);
    assert.equal(res.retrieval_metadata?.pipeline, 'universal_hybrid_v3');
  }

  // Multi-topic open-ended query: Passport + Traffic e-Challan
  const multi = await processCitizenGuidance({
    message: 'My passport police verification is stuck at RPO and I also got a wrong traffic e-challan on Parivahan',
    language: 'en',
    jurisdictionHint: { state: 'central' },
  });
  assert.equal(multi.status, 'guidance_ready');
  const multiIds = new Set(multi.sources.map((s) => s.id));
  assert.ok(multiIds.has('SRC-UNI-PASSPORT-SEVA'));
  assert.ok(multiIds.has('SRC-UNI-PARIVAHAN-TRANSPORT'));
});

test('Suite 3: Superseded laws (IPC/CrPC/IEA -> BNS/BNSS/BSA), stale source badge & conflict flagging', async () => {
  const res = await processCitizenGuidance({
    message: 'Police refused to file FIR under CrPC 154 for cheating IPC 420 and rejected my WhatsApp proof under Section 65B Evidence Act',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });

  assert.equal(res.status, 'guidance_ready');
  assert.ok(Array.isArray(res.superseded_notices) && res.superseded_notices.length >= 2);
  // Must NEVER cite repealed SRC-HIST-* in active verified sources[]
  assert.ok(!res.sources.some((s) => s.id.startsWith('SRC-HIST-')));
  // Must cite active BNS/BNSS/BSA replacements
  const activeIds = new Set(res.sources.map((s) => s.id));
  assert.ok(activeIds.has('SRC-CEN-BNSS-2023-S173') || activeIds.has('SRC-UNI-BNS-2023-CORE'));
  assert.ok(res.verification_summary.badges.some((b) => b.code === 'historical_law_updated'));

  // Stale source check (>180 days)
  const staleSummary = computeVerificationSummary({
    status: 'guidance_ready',
    jurisdiction: { level: 'central', verified: true },
    sources: [{ id: 'SRC-OLD', last_verified_at: '2024-01-01' }],
    language: 'en',
  });
  assert.ok(staleSummary.badges.some((b) => b.code === 'source_recheck_advised'));

  // Conflicting source registration check
  const conflictTestId = 'SRC-TEST-CONFLICT-PASSPORT';
  try {
    const conflictReg = ingestManualSource({
      source_id: conflictTestId,
      source_name: 'Passport Seva — Application & Police Verification Mirror',
      official_url: 'https://mea.gov.in/passport-mirror',
      issuing_authority: 'MEA',
      government_level: 'central',
      jurisdiction_code: 'IN-CENTRAL',
      subjects: ['passport'],
      doc_type: 'portal_guide',
      content_en: 'Passport Seva application portal details on alternate host.',
    });
    assert.ok(conflictReg.conflicts.length >= 1, 'Expected URL conflict against SRC-UNI-PASSPORT-SEVA');
  } finally {
    removeRuntimeSourceForTests(conflictTestId);
  }
});

test('Suite 4: All-India 28 States + 8 UTs coverage & honest unverified state boundaries', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const jRes = await fetch(`${baseUrl}/api/v1/knowledge/jurisdictions`);
    assert.equal(jRes.status, 200);
    const jData = await jRes.json();
    const list = jData.jurisdictions || [];
    assert.equal(list.filter((j) => j.level === 'central').length, 1);
    assert.equal(list.filter((j) => j.level === 'state').length, 28);
    assert.equal(list.filter((j) => j.level === 'ut').length, 8);

    const covRes = await fetch(`${baseUrl}/api/v1/knowledge/coverage`);
    assert.equal(covRes.status, 200);
    const cov = await covRes.json();
    assert.equal(cov.india_coverage_counts.states_tracked, 28);
    assert.equal(cov.india_coverage_counts.uts_tracked, 8);
    assert.equal(cov.india_coverage_counts.verified_state_packs, 1);
    assert.ok(cov.unsupported_jurisdictions.some((u) => u.code === 'IN-LA'));
    assert.ok(cov.unsupported_jurisdictions.some((u) => u.code === 'IN-AS'));
  } finally {
    await new Promise((r) => server.close(r));
  }

  // Unverified state scheme (Kerala state pension) must stay unverified_jurisdiction + attach unverified discovery portal
  const keralaPension = await processCitizenGuidance({
    message: 'My state pension in Kochi Kerala has stopped for 4 months',
    language: 'en',
  });
  assert.equal(keralaPension.status, 'unverified_jurisdiction');
  assert.equal(keralaPension.jurisdiction.verified, false);
  assert.ok(keralaPension.discovered_sources?.some((d) => d.official_url === 'https://kerala.gov.in/' && d.verification_status === 'discovered_unverified'));

  // Central-law open-ended query in a UT (Ladakh Passport) must work cleanly via Central framework
  const ladakhPassport = await processCitizenGuidance({
    message: 'My passport police verification is stuck in Leh Ladakh',
    language: 'en',
  });
  assert.equal(ladakhPassport.status, 'guidance_ready');
  assert.ok(ladakhPassport.sources.some((s) => s.id === 'SRC-UNI-PASSPORT-SEVA'));
});

test('Suite 5: Ingestion connectors, robots.txt enforcement, SHA-256 versioning, supersession & official-only discovery', async () => {
  clearRobotsCache();

  // 1. robots.txt disallow blocks crawl cleanly
  const blockedFetch = async (url) => {
    if (String(url).endsWith('/robots.txt')) {
      return { ok: true, status: 200, text: async () => 'User-agent: *\nDisallow: /private/\n' };
    }
    return { ok: true, status: 200, text: async () => '<html><body>Should not crawl</body></html>' };
  };
  const blocked = await ingestPermittedWebPage(
    {
      feed_id: 'TEST-BLOCK',
      source_id: 'SRC-TEST-BLOCKED',
      source_name: 'Blocked Page',
      official_url: 'https://india.gov.in/private/doc',
      issuing_authority: 'GoI',
      government_level: 'central',
      jurisdiction_code: 'IN-CENTRAL',
      subjects: ['public_services'],
      doc_type: 'portal_guide',
    },
    { fetchImpl: blockedFetch }
  );
  assert.equal(blocked.status, 'failed_robots');

  // 2. Permitted crawl + SHA-256 version bump + supersession detection
  const v1Id = 'SRC-TEST-OLD-CIRCULAR';
  const v2Id = 'SRC-TEST-NEW-CIRCULAR';
  try {
    const oldRes = ingestDownloadableDocument(
      {
        source_id: v1Id,
        source_name: 'Old Subsidy Circular',
        official_url: 'https://myscheme.gov.in/old-circular',
        issuing_authority: 'MeitY',
        government_level: 'central',
        jurisdiction_code: 'IN-CENTRAL',
        subjects: ['government_schemes'],
        doc_type: 'circular',
      },
      { rawText: 'Initial circular text on old subsidy guidelines and application steps.' }
    );
    assert.equal(oldRes.action, 'created');
    assert.equal(oldRes.source.verification_status, 'ingested_unverified');

    const v2Res = ingestDownloadableDocument(
      {
        source_id: v1Id,
        source_name: 'Old Subsidy Circular',
        official_url: 'https://myscheme.gov.in/old-circular',
        issuing_authority: 'MeitY',
        government_level: 'central',
        jurisdiction_code: 'IN-CENTRAL',
        subjects: ['government_schemes'],
        doc_type: 'circular',
      },
      { rawText: 'Updated circular text with revised eligibility limits and deadlines.' }
    );
    assert.equal(v2Res.action, 'updated');
    assert.equal(v2Res.source.version_history.length, 1);
    assert.notEqual(v2Res.source.document_version, oldRes.source.document_version);

    const newRes = ingestDownloadableDocument(
      {
        source_id: v2Id,
        source_name: 'New Consolidated Subsidy Notification',
        official_url: 'https://myscheme.gov.in/new-circular',
        issuing_authority: 'MeitY',
        government_level: 'central',
        jurisdiction_code: 'IN-CENTRAL',
        subjects: ['government_schemes'],
        doc_type: 'notification',
      },
      { rawText: `This notification supersedes ${v1Id} and sets new scheme rules.` }
    );
    assert.equal(newRes.superseded_id, v1Id);
    assert.equal(getUniversalSourceById(v1Id).active_status, 'superseded');
    assert.equal(getUniversalSourceById(v1Id).superseded_by_id, v2Id);
  } finally {
    removeRuntimeSourceForTests(v1Id);
    removeRuntimeSourceForTests(v2Id);
  }

  // 3. Discovery must reject commercial domains and keep .gov.in marked discovered_unverified
  assert.equal(isApprovedOfficialUrl('https://random-blog.com/rti'), false);
  assert.equal(isApprovedOfficialUrl('http://indiacode.nic.in/'), false);
  assert.equal(isApprovedOfficialUrl('https://www.indiacode.nic.in/'), true);

  const disc = await discoverExternalOfficialSources({
    query: 'Tamil Nadu building permit',
    jurisdiction: { state: 'Tamil Nadu', state_code: 'IN-TN' },
    searchAdapter: async () => [
      { title: 'Commercial Legal Blog', official_url: 'https://privatelegalblog.com/tn-permit', summary: 'Blog' },
      { title: 'TN Official Portal', official_url: 'https://www.tn.gov.in/department', summary: 'Official TN dept' },
    ],
  });
  assert.equal(disc.rejected_non_official_count, 1);
  assert.equal(disc.discovered_sources.length, 1);
  assert.equal(disc.discovered_sources[0].verification_status, 'discovered_unverified');

  const syncDry = await runScheduledSyncCycle({ dryRun: true });
  assert.ok(syncDry.total_feeds >= 5);
});

test('Suite 6: Multilingual queries, truly unknown questions, and Knowledge REST API endpoints', async () => {
  // Hinglish open-ended query
  const hinglishDeposit = await processCitizenGuidance({
    message: 'Mera makan malik security deposit wapas nahi kar raha hai Lucknow mein',
    language: 'hi',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(hinglishDeposit.status, 'guidance_ready');
  assert.ok(hinglishDeposit.sources.some((s) => s.id === 'SRC-UNI-TENANCY-SECURITY-DEPOSIT'));

  // Regional Indian script detection (Tamil)
  const tamilQuery = await processCitizenGuidance({
    message: 'எனது பாஸ்போர்ட் போலீஸ் சரிபார்ப்பு நிலுவையில் உள்ளது',
    language: 'en',
  });
  assert.equal(tamilQuery.retrieval_metadata?.detected_script, 'ta');

  // Truly unknown / out-of-scope query discloses limitation honestly
  const unknown = await processCitizenGuidance({
    message: 'Can I register an amateur radio callsign for an orbital habitat on Mars?',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(unknown.status, 'insufficient_sources');
  assert.ok(unknown.uncertainty_notes.length > 0);
  assert.equal(unknown.human_referral.recommended, true);

  // Check /api/v1/knowledge/search and /api/v1/sources?include_universal=true
  const { server, baseUrl } = await startTestServer();
  try {
    const searchRes = await fetch(`${baseUrl}/api/v1/knowledge/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'cheque bounce 138 demand notice' }),
    });
    assert.equal(searchRes.status, 200);
    const searchJson = await searchRes.json();
    assert.ok(searchJson.results.some((r) => r.id === 'SRC-UNI-CHEQUE-BOUNCE-NI138'));

    const uniSourcesRes = await fetch(`${baseUrl}/api/v1/sources?include_universal=true`);
    assert.equal(uniSourcesRes.status, 200);
    const uniSources = await uniSourcesRes.json();
    assert.ok(uniSources.total >= 60);

    // Direct retrieval sanity
    const direct = retrieveUniversalKnowledge({ query: 'sanchar saathi lost phone imei ceir' });
    assert.ok(direct.results.some((r) => r.id === 'SRC-UNI-SANCHAR-SAATHI-TELECOM'));
  } finally {
    await new Promise((r) => server.close(r));
  }
});
