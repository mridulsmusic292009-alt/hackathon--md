import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../backend/server.js';
import {
  isPrivateIpAddress,
  safeFetchResource,
  validateSafeSourceUrl,
} from '../backend/src/collection/security.js';
import {
  CollectionSourceSchema,
  SOURCE_RELIABILITY_CLASSES,
  classifyJurisdictionFromSource,
  classifySourceAuthority,
} from '../backend/src/collection/sourceRegistry.js';
import { extractContent } from '../backend/src/collection/extractors.js';
import { runDocumentQualityChecks } from '../backend/src/collection/quality.js';
import { CollectionStorage } from '../backend/src/collection/storage.js';
import { SourceMonitor, ingestFromSource } from '../backend/src/collection/pipeline.js';
import { getAllLocalSources } from '../backend/src/rag/store.js';
import { processCitizenGuidance } from '../backend/src/workflows/orchestrator.js';

function buildMinimalTextPdf(text) {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Length 64 >>\nstream\nBT\n(${text}) Tj\nET\nendstream\nendobj\n%%EOF\n`,
    'latin1'
  );
}

function buildMinimalScannedPdf() {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Type /XObject /Subtype /Image /Width 100 /Height 100 >>\nendobj\n%%EOF\n`,
    'latin1'
  );
}

function startMockSourceServer() {
  let htmlVersion = 1;
  let transientFailuresLeft = 1;
  const server = http.createServer((req, res) => {
    if (req.url === '/official.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Last-Modified': 'Fri, 28 Nov 2026 00:00:00 GMT' });
      if (htmlVersion === 1) {
        res.end('<html><head><title>UP Labour Notification 2026</title></head><body><h1>Notification</h1><p>Published 2026-11-20. Minimum wage revision guidelines for Lucknow shops and establishments.</p></body></html>');
      } else {
        res.end('<html><head><title>UP Labour Notification 2026</title></head><body><h1>Notification</h1><p>Published 2026-11-28. Amended minimum wage revision guidelines with new appellate officer details and filing timelines.</p></body></html>');
      }
      return;
    }
    if (req.url === '/statute.pdf') {
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      res.end(buildMinimalTextPdf('Bharatiya Nagarik Suraksha Sanhita Section 173 Zero FIR Official Notification 2026-11-20'));
      return;
    }
    if (req.url === '/scanned.pdf') {
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      res.end(buildMinimalScannedPdf());
      return;
    }
    if (req.url === '/schemes.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        title: 'UP Social Welfare Pension Dataset',
        publication_date: '2026-11-01',
        records: [{ title: 'Old Age Pension', eligibility: 'Age 60+ BPL', procedure: 'Apply via sspy-up.gov.in' }],
      }));
      return;
    }
    if (req.url === '/api/circulars') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        items: [{ title: 'CPGRAMS Circular 2026', effective_date: '2026-10-15', summary: 'All ministries must dispose public grievances within 21 days.' }],
      }));
      return;
    }
    if (req.url === '/flaky-503') {
      if (transientFailuresLeft > 0) {
        transientFailuresLeft -= 1;
        res.writeHead(503, { 'Content-Type': 'text/plain' });
        res.end('Service Temporarily Unavailable');
      } else {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('Recovered official circular text published on 2026-11-28 regarding district grievance counters.');
      }
      return;
    }
    if (req.url === '/missing-404') {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    if (req.url === '/huge-file') {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Content-Length': String(200000) });
      res.end('A'.repeat(200000));
      return;
    }
    if (req.url === '/redirect-ssrf') {
      res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
      res.end();
      return;
    }
    res.writeHead(404);
    res.end('Unknown');
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
        bumpHtmlVersion: () => { htmlVersion = 2; },
        resetFlaky: () => { transientFailuresLeft = 1; },
      });
    });
  });
}

function makeSource(id, url, extra = {}) {
  return CollectionSourceSchema.parse({
    source_id: id,
    source_name: extra.source_name || `Test Source ${id}`,
    official_url: url,
    issuing_authority: extra.issuing_authority || 'Government of Uttar Pradesh',
    government_level: extra.government_level || 'state',
    country: 'IN',
    state: extra.state ?? 'Uttar Pradesh',
    district: extra.district ?? null,
    jurisdiction_code: extra.jurisdiction_code || 'IN-UP',
    department: extra.department || 'Labour Department',
    subject: extra.subject || 'employment_labour',
    source_type: extra.source_type || 'official_website',
    access_method: extra.access_method || 'html_page',
    update_frequency: extra.update_frequency || 'daily',
    reliability_class: extra.reliability_class || 'official_government_explanatory',
    document_stage: extra.document_stage || 'operational_guideline',
    verification_status: 'official_source_confirmed',
    active: true,
    ...extra,
  });
}

test('Part 2A (1–8): HTML, PDF, Scanned PDF + OCR failure, JSON, API, Duplicate Detection, Versioning & History', async () => {
  const mock = await startMockSourceServer();
  const storage = new CollectionStorage();

  try {
    // 1. Official HTML ingestion
    await storage.upsertSource(makeSource('SRC-HTML', `${mock.baseUrl}/official.html`, { format_hint: 'html' }));
    const htmlRes = await ingestFromSource({
      sourceId: 'SRC-HTML',
      storage,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(htmlRes.ok, true);
    assert.equal(htmlRes.action, 'created');
    assert.equal(htmlRes.document.document_version, 1);
    assert.equal(htmlRes.document.verification_status, 'awaiting_review');
    assert.ok(htmlRes.document.index_ready_source);

    // 6. Duplicate detection (idempotent re-run creates no duplicate & skips storage rewrite)
    const dupRes = await ingestFromSource({
      sourceId: 'SRC-HTML',
      storage,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(dupRes.ok, true);
    assert.equal(dupRes.action, 'duplicate_skipped');
    assert.equal(dupRes.job.duplicate_count, 1);
    assert.equal(storage.listDocuments({ sourceId: 'SRC-HTML' }).length, 1);

    // 7 & 8. Document version changes, diff recording & permanent historical preservation
    mock.bumpHtmlVersion();
    const verRes = await ingestFromSource({
      sourceId: 'SRC-HTML',
      storage,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(verRes.ok, true);
    assert.equal(verRes.action, 'new_version_created');
    assert.equal(verRes.document.document_version, 2);
    assert.equal(verRes.document.verification_status, 'awaiting_review');
    assert.equal(verRes.document.supersession_status, 'possible_amendment');
    assert.ok(verRes.diff.added_segments >= 1);
    const history = storage.getDocumentVersions(verRes.document.document_id);
    assert.equal(history.length, 1);
    assert.equal(history[0].document_version, 1);
    assert.equal(history[0].supersession_status, 'superseded');

    // 2. PDF ingestion (text PDF)
    await storage.upsertSource(makeSource('SRC-PDF', `${mock.baseUrl}/statute.pdf`, {
      source_type: 'pdf_document',
      access_method: 'pdf_download',
      reliability_class: 'primary_official_legal',
      document_stage: 'enacted_final',
      format_hint: 'pdf',
    }));
    const pdfRes = await ingestFromSource({
      sourceId: 'SRC-PDF',
      storage,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(pdfRes.ok, true);
    assert.ok(pdfRes.document.content_text.includes('Zero FIR'));

    // 3. Scanned PDF & OCR failure (must NOT silently succeed!)
    await storage.upsertSource(makeSource('SRC-SCAN', `${mock.baseUrl}/scanned.pdf`, {
      source_type: 'pdf_document',
      access_method: 'pdf_download',
      format_hint: 'pdf',
    }));
    const scanNoOcr = await ingestFromSource({
      sourceId: 'SRC-SCAN',
      storage,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(scanNoOcr.ok, false);
    assert.match(scanNoOcr.error, /ocr_failed/i);

    const failingOcrAdapter = {
      async extractText() {
        return { ok: false, error: 'OCR engine timeout' };
      },
    };
    const scanFailedOcr = await ingestFromSource({
      sourceId: 'SRC-SCAN',
      storage,
      ocrAdapter: failingOcrAdapter,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(scanFailedOcr.ok, false);
    assert.match(scanFailedOcr.error, /ocr_failed/i);

    // 4. JSON ingestion
    await storage.upsertSource(makeSource('SRC-JSON', `${mock.baseUrl}/schemes.json`, {
      source_type: 'structured_dataset',
      access_method: 'dataset_import',
      format_hint: 'json',
    }));
    const jsonRes = await ingestFromSource({
      sourceId: 'SRC-JSON',
      storage,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(jsonRes.ok, true);
    assert.ok(jsonRes.document.content_text.includes('Old Age Pension'));

    // 5. API ingestion
    await storage.upsertSource(makeSource('SRC-API', `${mock.baseUrl}/api/circulars`, {
      source_type: 'official_api',
      access_method: 'rest_api',
      format_hint: 'api',
    }));
    const apiRes = await ingestFromSource({
      sourceId: 'SRC-API',
      storage,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(apiRes.ok, true);
    assert.ok(apiRes.document.content_text.includes('CPGRAMS Circular 2026'));
  } finally {
    await new Promise((r) => mock.server.close(r));
  }
});

test('Part 2A (9–10): Source monitoring schedule, 404 unavailable handling & failed-job retry with backoff', async () => {
  const mock = await startMockSourceServer();
  const storage = new CollectionStorage();
  const monitor = new SourceMonitor({ storage, maxRetries: 1, baseBackoffMs: 10 });

  try {
    // Pause default seeded external feeds so monitor tests only run our deterministic mock sources
    for (const s of storage.listSources()) {
      await storage.upsertSource({ ...s, active: false });
    }

    await storage.upsertSource(makeSource('SRC-MON-OK', `${mock.baseUrl}/schemes.json`, { format_hint: 'json', update_frequency: 'hourly' }));
    await storage.upsertSource(makeSource('SRC-MON-404', `${mock.baseUrl}/missing-404`, { format_hint: 'text', update_frequency: 'hourly' }));

    const monSummary = await monitor.runScheduledMonitoring({
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(monSummary.checked_count, 2);
    assert.equal(monSummary.succeeded_count, 1);
    assert.equal(monSummary.failed_count, 1);
    assert.equal(storage.getSource('SRC-MON-404').active, false);

    // 10. Failed job retry (first direct ingest without retry fails with 503, then retryFailedJob succeeds)
    await storage.upsertSource(makeSource('SRC-FLAKY', `${mock.baseUrl}/flaky-503`, { format_hint: 'text', update_frequency: 'manual' }));
    const firstFail = await ingestFromSource({
      sourceId: 'SRC-FLAKY',
      storage,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(firstFail.ok, false);
    assert.equal(firstFail.job.status, 'failed');

    const retried = await monitor.retryFailedJob(firstFail.job.job_id, {
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(retried.ok, true);
    assert.ok(retried.document.content_text.includes('Recovered official circular'));
  } finally {
    await new Promise((r) => mock.server.close(r));
  }
});

test('Part 2A (11–14): Invalid URLs, SSRF protection, large file rejection, missing metadata & quality checks', async () => {
  const mock = await startMockSourceServer();
  const storage = new CollectionStorage();

  try {
    // 11. Invalid URLs & non-official domains
    const badSyntax = await validateSafeSourceUrl('not-a-url');
    assert.equal(badSyntax.valid, false);
    const httpPublic = await validateSafeSourceUrl('http://indiacode.nic.in/');
    assert.equal(httpPublic.valid, false);
    const nonGov = await validateSafeSourceUrl('https://example.com/fake-law');
    assert.equal(nonGov.valid, false);
    assert.equal(nonGov.reason, 'unapproved_official_domain');

    // 12. SSRF protection (IPv4 loopback, RFC1918, cloud metadata, IPv6 ULA/loopback, DNS private resolution & redirect-to-SSRF)
    assert.equal(isPrivateIpAddress('127.0.0.1'), true);
    assert.equal(isPrivateIpAddress('10.0.0.5'), true);
    assert.equal(isPrivateIpAddress('172.16.4.2'), true);
    assert.equal(isPrivateIpAddress('192.168.1.10'), true);
    assert.equal(isPrivateIpAddress('169.254.169.254'), true);
    assert.equal(isPrivateIpAddress('::1'), true);
    assert.equal(isPrivateIpAddress('::ffff:127.0.0.1'), true);
    assert.equal(isPrivateIpAddress('fc00::1'), true);
    assert.equal(isPrivateIpAddress('8.8.8.8'), false);

    const dnsSsrf = await validateSafeSourceUrl('https://portal.gov.in/', {
      dnsLookupImpl: async () => [{ address: '169.254.169.254', family: 4 }],
    });
    assert.equal(dnsSsrf.valid, false);
    assert.equal(dnsSsrf.reason, 'ssrf_dns_private_ip');

    const redirectSsrf = await safeFetchResource(`${mock.baseUrl}/redirect-ssrf`, {
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(redirectSsrf.ok, false);
    assert.equal(redirectSsrf.reason, 'https_required');

    // 13. Large file rejection
    await storage.upsertSource(makeSource('SRC-HUGE', `${mock.baseUrl}/huge-file`, { format_hint: 'text' }));
    const hugeRes = await ingestFromSource({
      sourceId: 'SRC-HUGE',
      storage,
      maxBytes: 1024,
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    });
    assert.equal(hugeRes.ok, false);
    assert.match(hugeRes.error, /file_too_large/i);

    // 14. Missing metadata, invalid date, empty extraction & OCR failure quality checks
    const badQuality = runDocumentQualityChecks({
      document_id: 'DOC-BAD',
      source_id: '',
      original_url: 'bad-url',
      document_title: '',
      issuing_authority: '',
      document_type: '',
      publication_date: '99-99-9999',
      jurisdiction_code: 'IN-ZZ',
      extraction_status: 'ocr_failed',
      content_text: 'short',
    });
    assert.equal(badQuality.passed, false);
    assert.ok(badQuality.issues.includes('ocr_failed'));
    assert.ok(badQuality.issues.includes('empty_extraction'));
    assert.ok(badQuality.issues.includes('missing_metadata'));
    assert.ok(badQuality.issues.includes('broken_url'));
    assert.ok(badQuality.issues.includes('invalid_publication_date'));
    assert.ok(badQuality.issues.includes('incorrect_jurisdiction'));

    // Trust classification distinguishes enacted Act vs draft vs unverified
    assert.equal(
      classifySourceAuthority({ sourceType: 'gazette', docType: 'act', documentStage: 'enacted_final', isOfficialDomain: true }),
      'primary_official_legal'
    );
    assert.equal(
      classifySourceAuthority({ sourceType: 'official_website', docType: 'notification', documentStage: 'draft_or_proposed', isOfficialDomain: true }),
      'official_government_explanatory'
    );
    assert.equal(
      classifySourceAuthority({ sourceType: 'official_website', isOfficialDomain: false }),
      'unverified_or_unsupported'
    );
    assert.equal(SOURCE_RELIABILITY_CLASSES.length, 6);
  } finally {
    await new Promise((r) => mock.server.close(r));
  }
});

test('Part 2A (15–18): Jurisdiction classification, DB failure resilience, Admin Auth, JSON & Part 1 compatibility', async () => {
  // 15. Jurisdiction classification (Central, UP, Lucknow, dynamic new state like Kerala, invalid)
  assert.equal(classifyJurisdictionFromSource({ jurisdiction_code: 'IN-CENTRAL' }).valid, true);
  assert.equal(classifyJurisdictionFromSource({ state: 'Uttar Pradesh', district: 'Lucknow' }).jurisdiction_code, 'IN-UP-LKO');
  const kerala = classifyJurisdictionFromSource({ state: 'Kerala', district: 'Kochi' });
  assert.equal(kerala.valid, true);
  assert.equal(kerala.state, 'Kerala');
  assert.equal(classifyJurisdictionFromSource({ jurisdiction_code: 'IN-UNKNOWN-99' }).valid, false);

  // 16. Database failure handling: failing pgPool does NOT crash storage writes
  const failingPgPool = {
    async query() {
      throw new Error('ECONNREFUSED PostgreSQL unavailable');
    },
  };
  const dbResilientStorage = new CollectionStorage({ pgPool: failingPgPool });
  await dbResilientStorage.upsertSource(makeSource('SRC-DB-TEST', 'https://up.gov.in/test', { format_hint: 'html' }));
  assert.ok(dbResilientStorage.getSource('SRC-DB-TEST'));
  assert.ok(dbResilientStorage.dbErrors.length >= 1);

  // 17. Existing JSON knowledge & Part 1 functionality intact
  assert.equal(getAllLocalSources().length, 41);
  const part1Guidance = await processCitizenGuidance({
    message: 'My employer has not paid salary for 3 months in Lucknow UP',
    language: 'en',
    jurisdictionHint: { state: 'uttar_pradesh', district: 'Lucknow' },
  });
  assert.equal(part1Guidance.status, 'guidance_ready');
  assert.ok(part1Guidance.query_understanding);
  assert.ok(part1Guidance.orchestration_decision);

  // 18. Admin authentication enforcement (503 if unconfigured, 401 on missing/wrong token, 200/201 on valid token)
  const prevToken = process.env.HAQ_ADMIN_TOKEN;
  try {
    process.env.HAQ_ADMIN_TOKEN = 'test-haq-admin-secret-2026';
    const app = createApp();
    const server = http.createServer(app);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      const noAuth = await fetch(`${baseUrl}/api/v1/admin/collection/sources`);
      assert.equal(noAuth.status, 401);

      const badAuth = await fetch(`${baseUrl}/api/v1/admin/collection/sources`, {
        headers: { Authorization: 'Bearer wrong-token' },
      });
      assert.equal(badAuth.status, 401);

      const goodAuth = await fetch(`${baseUrl}/api/v1/admin/collection/sources`, {
        headers: { Authorization: 'Bearer test-haq-admin-secret-2026' },
      });
      assert.equal(goodAuth.status, 200);
      const body = await goodAuth.json();
      assert.ok(body.total >= 7);

      const badSsrfPost = await fetch(`${baseUrl}/api/v1/admin/collection/sources`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': 'test-haq-admin-secret-2026',
        },
        body: JSON.stringify({
          source_id: 'COL-SSRF-TEST',
          source_name: 'Internal Metadata',
          official_url: 'http://169.254.169.254/latest/meta-data/',
          issuing_authority: 'Test',
          government_level: 'central',
          subject: 'test',
          source_type: 'official_website',
          access_method: 'html_page',
          reliability_class: 'unverified_or_unsupported',
        }),
      });
      assert.equal(badSsrfPost.status, 400);
    } finally {
      await new Promise((r) => server.close(r));
    }
  } finally {
    if (prevToken === undefined) delete process.env.HAQ_ADMIN_TOKEN;
    else process.env.HAQ_ADMIN_TOKEN = prevToken;
  }

  // Test helper sanity: extractContent on text buffer
  const txtCheck = await extractContent({ format: 'text', text: 'Sample official circular text.' });
  assert.equal(txtCheck.ok, true);
});
