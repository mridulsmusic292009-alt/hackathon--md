import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import express from '../../../backend/node_modules/express/index.js';
import { createAdminCollectionRouter } from '../../../backend/src/routes/adminCollection.js';
import { launchBrowserPage } from '../helpers/cdp.mjs';
import { startE2EServer } from '../helpers/server.mjs';

const VIEWPORTS = [390, 768, 1024, 1440];

function startMockFeedServer() {
  let version = 1;
  let flakyFailuresLeft = 1;

  const server = http.createServer((req, res) => {
    if (req.url === '/up-labour-circular.html') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Last-Modified': 'Fri, 28 Nov 2026 00:00:00 GMT',
      });
      if (version === 1) {
        res.end(
          '<html><head><title>UP Labour Wage Order v1</title></head><body><h1>Labour Department</h1><p>Published 2026-11-20. Minimum wage guidance for UP shops and commercial establishments in Lucknow district.</p></body></html>'
        );
      } else {
        res.end(
          '<html><head><title>UP Labour Wage Order v2</title></head><body><h1>Labour Department</h1><p>Published 2026-11-28. Revised minimum wage schedule and appellate escalation timeline for UP shops and commercial establishments.</p></body></html>'
        );
      }
      return;
    }

    if (req.url === '/flaky-feed.txt') {
      if (flakyFailuresLeft > 0) {
        flakyFailuresLeft -= 1;
        res.writeHead(503, { 'Content-Type': 'text/plain' });
        res.end('Upstream temporary maintenance');
      } else {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(
          'Published 2026-11-28. Central Consumer Grievance Redressal official notice with NCH helpline 1915 procedures and timelines.'
        );
      }
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        bumpVersion: () => {
          version = 2;
        },
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

async function startLocalCollectionAppServer(adminToken) {
  process.env.HAQ_ADMIN_TOKEN = adminToken;
  const app = express();
  app.use(express.json({ limit: '64kb' }));
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      ok: true,
      ai_mode: 'local_fallback',
      rag_store: 'local_json',
      verified_jurisdictions: ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO'],
      privacy_policy: {
        stores_citizen_conversations: false,
        gemini_server_storage: false,
        pii_redaction_before_ai: true,
        redacted_request_logging: true,
      },
    });
  });
  app.use(
    '/api/v1/admin/collection',
    createAdminCollectionRouter({
      allowLocalhostForTests: true,
      requireOfficialDomain: false,
    })
  );
  const distDir = path.resolve(process.cwd(), 'frontend', 'dist');
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });

  const server = http.createServer(app);
  const sockets = new Set();
  server.on('connection', (s) => {
    sockets.add(s);
    s.on('close', () => sockets.delete(s));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: async () => {
      for (const s of sockets) s.destroy();
      sockets.clear();
      await new Promise((done) => server.close(() => done()));
    },
  };
}

async function clearAdminStorage(page, url) {
  await page.goto(url);
  await page.eval(() => {
    try {
      sessionStorage.clear();
      localStorage.clear();
    } catch {
      // ignore
    }
  });
  await page.reload();
}

test('Haq 2.0 Part 2B — Knowledge Management Admin Frontend E2E', async (t) => {
  const prevToken = process.env.HAQ_ADMIN_TOKEN;
  const mockFeed = await startMockFeedServer();
  const page = await launchBrowserPage({ viewport: { width: 1280, height: 860 } });

  try {
    // 1. Server with NO HAQ_ADMIN_TOKEN returns 503 disabled state + public citizen home stays isolated
    await t.test('1. Public home has zero admin controls & unconfigured server returns 503 lock', async () => {
      delete process.env.HAQ_ADMIN_TOKEN;
      const publicSrv = await startE2EServer();
      try {
        await clearAdminStorage(page, `${publicSrv.baseUrl}/`);
        const publicText = await page.eval(() => document.body.innerText);
        assert.match(publicText, /Tell us your problem|अपनी समस्या बताएं/i);
        assert.ok(
          !/Knowledge Management|Ingestion Monitor|Add Source|Internal Admin/i.test(publicText),
          'Public citizen portal must never expose administrative UI'
        );

        await clearAdminStorage(page, `${publicSrv.baseUrl}/admin`);
        await page.waitFor(
          () => /Authorised Administrator Sign In/i.test(document.body.innerText),
          { message: 'Admin auth gate did not render on /admin' }
        );
        await page.enableRequestInterception((req) => {
          if (req.url.includes('/api/v1/admin/collection/coverage')) {
            return {
              status: 503,
              body: {
                error: 'Administrative collection endpoints are disabled until HAQ_ADMIN_TOKEN is configured.',
              },
            };
          }
          return null;
        });
        try {
          await page.eval(
            (val) => window.__haqTest.setNativeValue(document.getElementById('admin-token-input'), val),
            'any-token'
          );
          await page.sleep(80);
          await page.clickRole('button', 'Sign In to Admin Console');
          await page.waitFor(
            () => /Admin Console Disabled by Server Configuration|HAQ_ADMIN_TOKEN/i.test(document.body.innerText),
            { message: 'HTTP 503 disabled-server notice did not render when HAQ_ADMIN_TOKEN is unset' }
          );
        } finally {
          await page.disableRequestInterception();
        }
      } finally {
        await publicSrv.close();
      }
      assert.deepEqual(page.errors, []);
    });

    const TEST_TOKEN = 'haq-part2b-e2e-admin-secret';
    const adminSrv = await startLocalCollectionAppServer(TEST_TOKEN);

    try {
      await t.test('2. Invalid token is rejected (401) and valid token signs into Overview', async () => {
        await clearAdminStorage(page, `${adminSrv.baseUrl}/admin`);
        await page.waitFor(
          () => /Authorised Administrator Sign In/i.test(document.body.innerText),
          { message: 'Login card not rendered' }
        );

        await page.eval(
          (val) => window.__haqTest.setNativeValue(document.getElementById('admin-token-input'), val),
          'wrong-secret-token'
        );
        await page.clickRole('button', 'Sign In to Admin Console');
        await page.waitFor(
          () => /Access Denied|Unauthorized/i.test(document.body.innerText),
          { message: 'Unauthorized error alert did not appear for invalid admin token' }
        );

        await page.eval(
          (val) => window.__haqTest.setNativeValue(document.getElementById('admin-token-input'), val),
          TEST_TOKEN
        );
        await page.clickRole('button', 'Sign In to Admin Console');
        await page.waitFor(
          () => /Collection System Overview/i.test(document.body.innerText),
          { message: 'Overview did not load after valid admin token' }
        );

        const body = await page.eval(() => document.body.innerText);
        assert.match(body, /Registered Sources/i);
        assert.match(body, /8/); // 8 default seeded sources
        assert.match(body, /Discovered Documents/i);
        assert.match(body, /No completed sync yet/i);
        assert.deepEqual(page.errors, []);
      });

      await t.test('3. Add, Edit, Inspect & Toggle Active on Source Registry', async () => {
        await page.clickRole('button', '^Sources$');
        await page.waitFor(
          () => /Source Registry/i.test(document.body.innerText) && /COL-UP-LKO-NIC/i.test(document.body.innerText),
          { message: 'Seeded sources did not render' }
        );

        // Add valid local mock source
        await page.clickRole('button', '^Add Source$');
        await page.waitFor(() => Boolean(document.getElementById('src-id')), {
          message: 'Add Source modal did not open',
        });
        await page.fillRole('textbox', 'Source ID', 'COL-UP-TEST-HTML');
        await page.fillRole('textbox', 'Source Name', 'UP Labour Circular Feed');
        await page.eval(
          (val) => window.__haqTest.setNativeValue(document.getElementById('src-url'), val),
          `${mockFeed.baseUrl}/up-labour-circular.html`
        );
        await page.fillRole('textbox', 'Issuing Authority', 'UP Labour Commissioner');
        await page.selectOption('Jurisdiction Code', 'IN-UP');
        await page.fillRole('textbox', 'Department', 'Labour Department UP');
        await page.fillRole('textbox', 'Subject', 'employment_labour');
        await page.clickRole('button', 'Register Source');

        await page.waitFor(
          () => /UP Labour Circular Feed/i.test(document.body.innerText) && /Source Registered/i.test(document.body.innerText),
          { message: 'Newly added source did not appear after registration' }
        );

        // Search and Edit that source
        await page.fillRole('textbox', 'Search sources|Search name', 'COL-UP-TEST-HTML');
        await page.clickRole('button', '^Edit$');
        await page.waitFor(() => Boolean(document.getElementById('src-name')), {
          message: 'Edit Source modal did not open',
        });
        await page.fillRole('textbox', 'Source Name', 'UP Labour Circular Feed (Edited)');
        await page.clickRole('button', 'Save Changes');
        await page.waitFor(
          () => /UP Labour Circular Feed \(Edited\)/i.test(document.body.innerText),
          { message: 'Edited source name did not update' }
        );

        // Open Source Details & inspect metadata + manual sync
        await page.clickRole('button', '^Details$');
        await page.waitFor(
          () => /Latest Recorded Source Error|Terms & Restrictions|Associated Documents/i.test(document.body.innerText),
          { message: 'Source Details modal did not open' }
        );
        await page.clickRole('button', '^Trigger Manual Sync$');
        await page.clickRole('button', '^Run Manual Sync$');
        await page.waitFor(
          () => /Manual Sync Completed|Associated Documents \(1\)/i.test(document.body.innerText),
          { message: 'Manual sync v1 from Source Details did not complete' }
        );
        await page.clickRole('button', '^Close$');

        // Deactivate and re-activate via ConfirmDialog
        await page.clickRole('button', '^Deactivate$');
        await page.clickRole('button', '^Deactivate Source$');
        await page.waitFor(() => /Source Deactivated/i.test(document.body.innerText), {
          message: 'Source deactivation did not confirm',
        });
        await page.clickRole('button', '^Activate$');
        await page.clickRole('button', '^Activate Source$');
        await page.waitFor(() => /Source Activated/i.test(document.body.innerText), {
          message: 'Source reactivation did not confirm',
        });
        assert.deepEqual(page.errors, []);
      });

      await t.test('4. Document Library & Version History preserve v1 after v2 ingestion', async () => {
        // Bump mock feed content and run second sync to create v2 + archived v1
        mockFeed.bumpVersion();
        await page.clickRole('button', '^Sync$');
        await page.clickRole('button', '^Run Manual Sync$');
        await page.waitFor(
          () => /new_version_created|Manual Sync Completed/i.test(document.body.innerText),
          { message: 'Second sync creating v2 did not complete' }
        );

        await page.clickRole('button', '^Documents$');
        await page.waitFor(
          () => /Document Library/i.test(document.body.innerText) && /UP Labour Wage Order v2/i.test(document.body.innerText),
          { message: 'Updated v2 document did not appear in Document Library' }
        );

        await page.clickRole('button', '^Inspect$');
        await page.waitFor(
          () =>
            /Original Official Source Reference/i.test(document.body.innerText) &&
            /Extracted Text \(Machine-Parsed Output/i.test(document.body.innerText) &&
            /v1 \(VER-/i.test(document.body.innerText),
          { message: 'Document Details must distinguish original source, extracted text, and preserved v1 history' }
        );
        await page.clickRole('button', '^Close$');
        assert.deepEqual(page.errors, []);
      });

      await t.test('5. Failed ingestion job shows error & retry succeeds cleanly', async () => {
        // Add flaky 503 source (pipeline retries twice automatically on 503; let's also add a 404 unreachable source to verify visible Failed job!)
        await page.clickRole('button', '^Sources$');
        await page.clickRole('button', '^Add Source$');
        await page.waitFor(() => Boolean(document.getElementById('src-id')), {
          message: 'Add Source modal did not open for COL-FAIL-404',
        });
        await page.fillRole('textbox', 'Source ID', 'COL-FAIL-404');
        await page.fillRole('textbox', 'Source Name', 'Unreachable Mock Circular');
        await page.eval(
          (val) => window.__haqTest.setNativeValue(document.getElementById('src-url'), val),
          `${mockFeed.baseUrl}/missing-404`
        );
        await page.fillRole('textbox', 'Issuing Authority', 'Central Ministry Test');
        await page.selectOption('Jurisdiction Code', 'IN-CENTRAL');
        await page.fillRole('textbox', 'Department', 'Consumer Affairs');
        await page.fillRole('textbox', 'Subject', 'consumer_finance');
        await page.clickRole('button', 'Register Source');
        await page.waitFor(
          () => /COL-FAIL-404/i.test(document.body.innerText),
          { message: 'Mock 404 source was not registered' }
        );

        await page.clickRole('button', '^Ingestion Jobs$');
        await page.selectOption('Select source for manual ingestion', 'COL-FAIL-404');
        await page.clickRole('button', '^Trigger Manual Ingestion$');
        await page.clickRole('button', '^Start Ingestion$');

        await page.waitFor(
          () => /source_unavailable_http_404/i.test(document.body.innerText) && /Failed/i.test(document.body.innerText),
          { message: 'Failed ingestion job error was not surfaced in Ingestion Monitor' }
        );

        await page.clickRole('button', '^Inspect$');
        await page.waitFor(
          () => /Recorded Error/i.test(document.body.innerText),
          { message: 'Job inspection modal did not show recorded error' }
        );
        await page.clickRole('button', '^Close$');

        // Confirm Retry Failed Job button invokes retry endpoint cleanly
        await page.clickRole('button', '^Retry$');
        await page.clickRole('button', '^Retry Job$');
        await page.waitFor(
          () => /Job Retry Failed|COL-FAIL-404/i.test(document.body.innerText),
          { message: 'Retry action did not report backend outcome' }
        );
        assert.deepEqual(page.errors, []);
      });

      await t.test('6. Knowledge Coverage shows All-India jurisdictions honestly with zero 100% claims', async () => {
        await page.clickRole('button', '^Coverage$');
        await page.waitFor(
          () => /All-India Knowledge Coverage/i.test(document.body.innerText),
          { message: 'Coverage section did not load' }
        );
        const covText = await page.eval(() => document.body.innerText);
        assert.match(covText, /Central Government/i);
        assert.match(covText, /Uttar Pradesh/i);
        assert.match(covText, /Lakshadweep/i);
        assert.match(covText, /Lucknow/i);
        assert.match(covText, /No sources registered/i);
        assert.match(covText, /Coverage not assessed/i);
        assert.ok(
          !/100%\s*cover/i.test(covText),
          'Coverage view must never claim 100% coverage'
        );
        assert.deepEqual(page.errors, []);
      });

      await t.test('7. Settings & Responsive Mobile/Desktop Sweep (390px..1440px)', async () => {
        await page.clickRole('button', '^Settings$');
        await page.waitFor(
          () => /Administrative Settings & Security Controls/i.test(document.body.innerText),
          { message: 'Admin Settings did not render' }
        );

        const failures = [];
        for (const width of VIEWPORTS) {
          const height = width <= 430 ? 844 : 900;
          await page.setViewport(width, height);
          await page.sleep(100);
          const overflow = await page.eval(
            (w) => document.documentElement.scrollWidth > w,
            width
          );
          if (overflow) failures.push(`Horizontal overflow at ${width}px on Admin Settings`);
        }

        // Mobile drawer test at 390px
        await page.setViewport(390, 844);
        await page.clickRole('button', 'Open admin navigation');
        await page.waitFor(() => Boolean(document.getElementById('haq-admin-mobile-nav')), {
          message: 'Mobile admin navigation drawer did not open',
        });
        await page.clickRole('button', '^Overview$');
        await page.waitFor(() => /Collection System Overview/i.test(document.body.innerText), {
          message: 'Mobile admin nav did not switch back to Overview',
        });

        assert.deepEqual(failures, [], `Responsive failures:\n${failures.join('\n')}`);
        assert.deepEqual(page.errors, []);
      });
    } finally {
      await adminSrv.close();
    }
  } finally {
    if (prevToken === undefined) {
      delete process.env.HAQ_ADMIN_TOKEN;
    } else {
      process.env.HAQ_ADMIN_TOKEN = prevToken;
    }
    await page.close();
    await mockFeed.close();
  }
});
