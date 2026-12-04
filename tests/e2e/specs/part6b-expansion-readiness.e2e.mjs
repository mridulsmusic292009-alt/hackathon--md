import test from 'node:test';
import assert from 'node:assert/strict';
import { startE2EServer } from '../helpers/server.mjs';
import { launchBrowserPage } from '../helpers/cdp.mjs';
import {
  navigateTab,
  resetHomeAndClearStorage,
  submitHomeProblem,
  switchLanguage,
} from '../helpers/ui.mjs';

const SEVEN_VIEWPORTS = [360, 390, 430, 768, 1024, 1366, 1440];

test('Haq 2.0 Part 6B — All-India Experience, Multilingual, Voice & Readiness E2E', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 1366, height: 900 } });

  try {
    await t.test('1. Central, UP & Other-State (Bihar + District + Local Authority) without GPS permission', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');

      // Select Bihar, enter District=Patna, LocalAuthority=municipal -> no GPS requested, honest badge shown
      await page.selectOption('Your State / Area|आपका राज्य', 'Bihar');
      await page.fillRole('textbox', 'District / City', 'Patna');
      await page.selectOption('Local Authority', 'municipal');

      await page.waitFor(
        () => /Central rules apply · State portals unverified/i.test(document.body.innerText),
        { message: 'Honest non-verified state coverage badge did not render on Bihar selection' }
      );

      await submitHomeProblem(page, 'Municipal birth certificate has been delayed for 2 months');
      await page.waitFor(
        () => /State Rules Unverified: Bihar|Patna/i.test(document.body.innerText) && /Municipal/i.test(document.body.innerText),
        { message: 'Bihar municipal guidance with Patna district did not render' }
      );
      const body = await page.eval(() => document.body.innerText);
      assert.ok(!/fcs\.up\.gov\.in|UP Jan Sunwai/i.test(body), 'Must not show UP portals for Bihar');

      // Easy reset location back to verified UP without blocking
      await page.clickRole('button', '^Clear$');
      await page.clickRole('button', 'Reset location');
      await page.waitFor(
        () => /Verified coverage \(specified subjects\)/i.test(document.body.innerText),
        { message: 'Reset location did not restore verified state badge' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('2. Additional supported language (Marathi / Bengali) triggers cross-lingual query hint & preserves titles', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.fillRole('textbox', 'Type your problem|अपनी समस्या लिखें', 'माझी पगार थकली आहे पोलीस आणि तक्रार मदत');
      await page.waitFor(
        () => /Regional Indian script detected/i.test(document.body.innerText),
        { message: 'Cross-lingual notice did not appear for Marathi query markers' }
      );

      // Bengali triggers explicit cross-lingual regional script banner
      await page.fillRole('textbox', 'Type your problem|अपनी समस्या लिखें', 'আমার পেনশন এবং পুলিশের অভিযোগ সাহায্য চাই');
      await page.waitFor(
        () => /Regional Indian script detected/i.test(document.body.innerText),
        { message: 'Cross-lingual retrieval notice did not appear for Bengali script' }
      );
      await page.clickRole('button', 'Get Action Plan');
      await page.waitFor(
        () => /Official Sources/i.test(document.body.innerText),
        { message: 'Cross-lingual Bengali query did not resolve to guidance' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('3. Transparent Coverage & Languages tab + Sources Pagination', async () => {
      await navigateTab(page, 'sources');
      await page.waitFor(
        () =>
          /41 curated source\(s\)/i.test(document.body.innerText) &&
          /Page 1 of 4/i.test(document.body.innerText),
        { message: 'Sources pagination (Page 1 of 4 for 41 curated sources) did not render' }
      );

      // Next page works cleanly
      await page.clickRole('button', '^Next$');
      await page.waitFor(
        () => /Page 2 of 4/i.test(document.body.innerText),
        { message: 'Sources Next pagination failed' }
      );

      // Open Coverage & Languages tab
      await page.clickRole('tab', 'Coverage & Languages');
      await page.waitFor(
        () =>
          /Honest Coverage Notice/i.test(document.body.innerText) &&
          /of 37 tracked Indian jurisdictions/i.test(document.body.innerText) &&
          /Language Coverage \(3 full verified · 7 query-assisted\)/i.test(document.body.innerText),
        { message: 'All-India Coverage & 10-Language breakdown did not render from backend' }
      );
      await page.clickRole('button', '^Next$');
      await page.waitFor(
        () => /Page 2 of 4/i.test(document.body.innerText),
        { message: 'Paginated All-India jurisdictions Next failed' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('4. Settings Language Tiers & Voice Capabilities + Form Preservation on Network Failure/Retry', async () => {
      await navigateTab(page, 'settings');
      await page.waitFor(
        () =>
          /Supported Languages & Voice Capabilities/i.test(document.body.innerText) &&
          /Typed input always available/i.test(document.body.innerText) &&
          /No voice recordings stored/i.test(document.body.innerText),
        { message: 'Settings language & voice capability card did not render' }
      );

      // Simulate 500 failure on /api/v1/guide then Retry cleanly
      await navigateTab(page, 'home');
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      let failOnce = true;
      await page.enableRequestInterception(async (req) => {
        if (req.url.includes('/api/v1/guide') && failOnce) {
          failOnce = false;
          return { status: 500, body: { error: 'Temporary gateway drop' } };
        }
        return null;
      });
      try {
        await submitHomeProblem(page, 'Check my Right to Information appeal steps in Lucknow');
        await page.waitFor(
          () => /Could not load guidance/i.test(document.body.innerText) && Boolean(window.__haqTest.find('button', '^Retry$')),
          { message: 'Network/500 error recovery card with Retry did not render' }
        );
        await page.clickRole('button', '^Retry$');
        await page.waitFor(
          () => /Official Sources/i.test(document.body.innerText),
          { message: 'Retry did not recover cleanly to grounded guidance' }
        );
      } finally {
        await page.disableRequestInterception();
      }
      assert.deepEqual(page.errors, []);
    });

    await t.test('5. Hindi mode + 7-width (360..1440px) responsiveness across Home, Coverage & Settings', async () => {
      await switchLanguage(page, 'hi');
      await navigateTab(page, 'sources');
      await page.clickRole('tab', 'कवरेज और भाषाएं');
      await page.waitFor(
        () => /ईमानदार भारत-व्यापी कवरेज स्थिति/i.test(document.body.innerText),
        { message: 'Hindi Coverage notice did not render' }
      );

      await switchLanguage(page, 'en');
      const failures = [];
      for (const width of SEVEN_VIEWPORTS) {
        const height = width <= 430 ? 844 : 900;
        await page.setViewport(width, height);
        await page.sleep(80);
        const audit = await page.auditPageA11yAndLayout({
          expectedLang: 'en',
          screenName: `part6b-coverage@${width}`,
        });
        failures.push(...audit.failures);
      }
      assert.deepEqual(failures, [], `Part 6B Viewport/A11y failures:\n${failures.join('\n')}`);
      assert.deepEqual(page.errors, []);
    });
  } finally {
    await page.close();
    await srv.close();
  }
});
