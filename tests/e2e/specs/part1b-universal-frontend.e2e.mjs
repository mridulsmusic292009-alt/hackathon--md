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

test('Haq 2.0 Part 1B — Universal Intelligence Frontend E2E Verification', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 1440, height: 900 } });

  try {
    await t.test('1. Unfamiliar open-ended question works without selecting a category', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');

      const heroText = await page.eval(() => document.querySelector('main h1')?.innerText || '');
      assert.match(heroText, /Tell us your problem/i);

      await submitHomeProblem(
        page,
        'My cooperative housing society committee refuses to share annual audit accounts with flat members'
      );
      await page.waitFor(
        () => /Understanding Your Problem/i.test(document.body.innerText),
        { message: 'Guidance did not render for unfamiliar cooperative society query' }
      );

      const body = await page.eval(() => document.body.innerText);
      assert.ok(!/pre-verified topic packs/i.test(body), 'Must not show old topic-pack refusal copy');
      assert.ok(!/\d{1,3}%\s*(verified|confidence|match)/i.test(body), 'Must never fabricate % scores');
      assert.deepEqual(page.errors, []);
    });

    await t.test('2 & 3. Hindi and Hinglish open-ended queries render grounded guidance', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'hi');
      await submitHomeProblem(
        page,
        'मेरे मकान मालिक ने घर खाली करने के बाद भी मेरा सिक्योरिटी डिपॉजिट वापस नहीं किया है लखनऊ में'
      );
      await page.waitFor(
        () => /हक़ ने क्या समझा/i.test(document.body.innerText),
        { message: 'Hindi open-ended tenancy guidance did not render' }
      );
      const hiBody = await page.eval(() => document.body.innerText);
      assert.match(hiBody, /किराया|डिपॉजिट|Model Tenancy|Security Deposit/i);

      await page.clickRole('button', 'Clear|साफ करें');
      await page.waitFor(() => !window.__haqTest.find('button', 'Clear|साफ करें'), {
        message: 'Screen did not reset after clicking Clear',
      });
      await switchLanguage(page, 'en');
      await submitHomeProblem(
        page,
        'Mera makan malik security deposit wapas nahi kar raha aur dhamki de raha hai'
      );
      await page.waitFor(
        () =>
          !/checking official sources/i.test(document.body.innerText) &&
          /Understanding Your Problem/i.test(document.body.innerText),
        { message: 'Hinglish query guidance did not render' }
      );
      const hinglishBody = await page.eval(() => document.body.innerText);
      assert.match(hinglishBody, /Hinglish understood/i);
      assert.deepEqual(page.errors, []);
    });

    await t.test('4. Multiple connected problems render dynamic breakdown cards & multiple sources', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(
        page,
        'My employer has not paid salary for 3 months, threatened to fire me, and my landlord is refusing to return my security deposit'
      );
      await page.waitFor(
        () => /Connected Issues Identified/i.test(document.body.innerText),
        { message: 'Multi-issue connected breakdown did not render' }
      );
      const body = await page.eval(() => document.body.innerText);
      assert.match(body, /Unpaid Salary|Wage/i);
      assert.match(body, /Deposit|Tenancy|Landlord/i);
      assert.match(body, /Official Sources/i);
      assert.deepEqual(page.errors, []);
    });

    await t.test('5. Clarifying-question flow supports custom free-text answer in addition to quick options', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.selectOption('Your State / Area|आपका राज्य', 'auto');
      await submitHomeProblem(page, 'My pension has stopped for 5 months');

      await page.waitFor(
        () => /Uttar Pradesh State Pension/i.test(document.body.innerText),
        { message: 'Clarifying question quick options did not appear' }
      );

      await page.fillRole(
        'textbox',
        'Or type your answer|अपने शब्दों में उत्तर',
        'This is an Uttar Pradesh old-age pension in Lucknow'
      );
      await page.clickRole('button', 'Submit Answer|उत्तर भेजें');

      await page.waitFor(
        () => /Jan Sunwai|SSPY|sspy-up\.gov\.in/i.test(document.body.innerText),
        { message: 'Custom clarification answer did not resolve to UP pension guidance' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('6. Missing info, missing jurisdiction, and unverified state portals display honestly', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.selectOption('Your State / Area|आपका राज्य', 'auto');
      await submitHomeProblem(page, 'Help me');

      await page.waitFor(
        () => /What Information Is Missing/i.test(document.body.innerText),
        { message: 'Missing information panel did not render for sparse query' }
      );
      const sparseBody = await page.eval(() => document.body.innerText);
      assert.ok(!/pre-verified topic packs/i.test(sparseBody));

      // Non-UP state selected from full India jurisdiction dropdown
      await page.clickRole('button', 'Clear|साफ करें');
      await page.selectOption('Your State / Area|आपका राज्य', 'Bihar');
      await submitHomeProblem(page, 'My state old age pension in Patna has stopped and my ration card is blocked');
      await page.waitFor(
        () => /State Rules Unverified|Additional Official-Domain Portals/i.test(document.body.innerText),
        { message: 'Unverified state & discovered portal UI did not render for Bihar' }
      );
      const biharBody = await page.eval(() => document.body.innerText);
      assert.match(biharBody, /Unverified \(Newly Discovered\)/i);
      assert.match(biharBody, /state\.bihar\.gov\.in/i);
      assert.ok(!/fcs\.up\.gov\.in|UP Jan Sunwai/i.test(biharBody), 'Unverified Bihar cards must not show UP portal directions');
      assert.deepEqual(page.errors, []);
    });

    await t.test('7 & 8. Superseded laws, retrieved passages, source dates, current info & runtime validation recovery', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(
        page,
        'Police refused to register my FIR under IPC 420 and CrPC 154 in Lucknow, what is the latest 2026 rule?'
      );
      await page.waitFor(
        () => /Updated Law \/ Portal Transition Notice/i.test(document.body.innerText),
        { message: 'Superseded IPC/CrPC -> BNS/BNSS transition notice did not render' }
      );
      const body = await page.eval(() => document.body.innerText);
      assert.match(body, /Confirm Current Rates, Fees & Recent Circulars/i);
      assert.match(body, /Effective:/i);
      assert.match(body, /Verified:/i);

      // Runtime API response validator catches malformed /api/v1/guide payload cleanly
      await page.clickRole('button', 'Clear|साफ करें');
      await page.enableRequestInterception((req) => {
        if (req.url.includes('/api/v1/guide')) {
          return { status: 200, body: { status: 'guidance_ready', problem_summary: '' } };
        }
        return null;
      });
      try {
        await submitHomeProblem(page, 'Check invalid payload handling');
        await page.waitFor(
          () => {
            const alert = window.__haqTest.queryRole('alert')[0];
            return Boolean(alert && window.__haqTest.find('button', 'Retry|पुनः प्रयास'));
          },
          { message: 'Malformed API response did not trigger safe validation error alert' }
        );
      } finally {
        await page.disableRequestInterception();
      }
      assert.deepEqual(page.errors, []);
    });

    await t.test('9 & 10. Sources universal/historical toggles, Checklist general_other & Voice STT', async () => {
      const speechInitId = await page.addInitScript(`
        window.SpeechRecognition = class {
          start() {
            setTimeout(() => {
              this.onresult?.({
                resultIndex: 0,
                results: {
                  length: 1,
                  0: { isFinal: true, 0: { transcript: 'My landlord is holding my security deposit in Lucknow' } }
                }
              });
              this.onend?.();
            }, 25);
          }
          stop() {}
          abort() {}
        };
      `);
      try {
        await resetHomeAndClearStorage(page, srv.baseUrl);
        await switchLanguage(page, 'en');
        await page.clickRole('button', 'Tap to Speak|बोलकर बताएं');
        await page.waitFor(
          () => /Please confirm Haq heard you accurately/i.test(document.body.innerText),
          { message: 'Voice confirm card did not appear' }
        );
      } finally {
        await page.removeInitScript(speechInitId);
      }

      await navigateTab(page, 'sources');
      await page.waitFor(
        () => /41 curated source/i.test(document.body.innerText),
        { message: 'Default Sources count (41) changed unexpectedly' }
      );
      await page.clickRole('button', 'Include Universal Sources');
      await page.waitFor(
        () => /6[0-9] curated source/i.test(document.body.innerText),
        { message: 'Universal sources toggle did not load extended registry' }
      );
      await page.clickRole('button', 'Include Historical Laws');
      await page.waitFor(
        () => /Superseded/i.test(document.body.innerText),
        { message: 'Historical laws toggle did not surface superseded records' }
      );

      await navigateTab(page, 'documents');
      const hasGeneralOpt = await page.eval(() => {
        const sel = window.__haqTest.find('combobox', 'Load Checklist by Topic|विषय के अनुसार');
        return Array.from(sel?.options || []).some((o) => o.value === 'general_other');
      });
      assert.equal(hasGeneralOpt, true, 'Checklist topic selector must include general_other option');
      assert.deepEqual(page.errors, []);
    });

    await t.test('11. All 7 viewports (360px..1440px) pass A11y & zero-overflow audit on Part 1B guidance UI', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.selectOption('Your State / Area|आपका राज्य', 'Bihar');
      await submitHomeProblem(
        page,
        'My state old age pension is stopped and my ration card is blocked in Patna'
      );
      await page.waitFor(
        () => /Connected Issues Identified/i.test(document.body.innerText) && /Additional Official-Domain Portals/i.test(document.body.innerText),
        { message: 'Full Part 1B guidance view did not render before viewport sweep' }
      );

      const failures = [];
      for (const width of SEVEN_VIEWPORTS) {
        const height = width <= 430 ? 844 : 900;
        await page.setViewport(width, height);
        await page.sleep(100);
        const audit = await page.auditPageA11yAndLayout({
          expectedLang: 'en',
          screenName: `part1b-en@${width}`,
        });
        failures.push(...audit.failures);
      }
      assert.deepEqual(failures, [], `Viewport A11y/layout failures:\n${failures.join('\n')}`);
      assert.deepEqual(page.errors, []);
    });
  } finally {
    await page.close();
    await srv.close();
  }
});
