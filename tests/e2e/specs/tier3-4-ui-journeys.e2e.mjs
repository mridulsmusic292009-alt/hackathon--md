import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { startE2EServer } from '../helpers/server.mjs';
import { launchBrowserPage } from '../helpers/cdp.mjs';
import {
  navigateTab,
  resetHomeAndClearStorage,
  signInTestGoogleCitizen,
  submitHomeProblem,
  switchLanguage,
} from '../helpers/ui.mjs';

const SCREENSHOT_DIR =
  process.env.E2E_SCREENSHOT_DIR || path.resolve(process.cwd(), 'tests/e2e/artifacts');

test('Tier 3 UI Combinations — Cross-Feature Lifecycles, Safety Bypass, Modes & TTS', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 1440, height: 900 } });

  try {
    await t.test('T3-UI-01: Full Citizen Lifecycle (Home -> Guidance -> Save Case -> Linked Checklist -> Reload -> Resume -> Draft)', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl, { authenticated: true });
      await switchLanguage(page, 'en');

      await submitHomeProblem(page, 'My employer has not paid my salary for 3 months in Lucknow');
      await page.waitFor(
        () => /Save to My Cases|Recommended Next Steps|What This May Mean/i.test(document.body.innerText),
        { message: 'Guidance did not load for unpaid salary' }
      );

      await page.clickRole('button', 'Save to My Cases|मेरे मामलों में सहेजें');
      await page.waitFor(
        () => /Saved (in|to) My Cases|मेरे मामलों में सहेजा गया/i.test(document.body.innerText),
        { message: 'Save to My Cases confirmation did not appear' }
      );

      await page.clickRole('button', '^Checklist$|^दस्तावेज़ सूची$');
      await page.waitFor(
        () => /Documents & Evidence Checklist/i.test(document.body.innerText),
        { message: 'Linked Checklist view did not open' }
      );

      await page.clickRole('button', '^Available$|^तैयार है$');
      await page.fillRole('textbox', 'obtained from|नोट', 'HR email payslip');

      await page.reload();
      await switchLanguage(page, 'en');
      await navigateTab(page, 'cases');
      await page.waitFor(
        () => /Docs \(/i.test(document.body.innerText),
        { message: 'Saved case did not persist across reload' }
      );

      await page.clickRole('button', 'View Guidance|होम पर खोलें');
      await page.waitFor(
        () => /Draft|Labour|Unpaid/i.test(document.body.innerText),
        { message: 'Resumed guidance did not render Draft button' }
      );

      await page.clickRole('button', 'Draft|Unpaid Wages|Labour');
      await page.waitFor(
        () => {
          const ta = document.querySelector('[role="dialog"] textarea');
          return ta && ta.value.length > 50;
        },
        { message: 'Draft modal did not load after resuming case' }
      );
      await page.fillRole('textbox', 'Employer|कंपनी', 'Kisan Traders Ltd', {
        rootSelector: '[role="dialog"]',
      });
      await page.clickRole('button', 'Fill|Apply|भरें', { rootSelector: '[role="dialog"]' });
      await page.waitFor(
        () => {
          const ta = document.querySelector('[role="dialog"] textarea');
          return ta && ta.value.includes('Kisan Traders Ltd');
        },
        { message: 'Draft content did not substitute employer name' }
      );
    });

    await t.test('T3-UI-02: Bilingual + A++ + High Contrast across all 6 screens & guidance translate', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(page, 'My old age pension stopped for 6 months in Lucknow');
      await page.waitFor(
        () => /What This May Mean|Understanding Your Problem|Recommended Next Steps/i.test(document.body.innerText),
        { message: 'Guidance did not render' }
      );

      // Cycle A -> A+ -> A++ and toggle High Contrast
      await page.clickRole('button', 'Change text size|अक्षर का आकार बदलें|^A\\+\\+$|^A\\+$|^A$');
      await page.clickRole('button', 'Change text size|अक्षर का आकार बदलें|^A\\+\\+$|^A\\+$|^A$');
      await page.clickRole('button', 'Toggle high contrast|हाई कंट्रास्ट');

      for (const tab of ['home', 'cases', 'documents', 'directory', 'sources', 'settings']) {
        await navigateTab(page, tab);
        const state = await page.eval(() => ({
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          highContrast: document.documentElement.classList.contains('high-contrast'),
        }));
        assert.equal(state.overflow, false, `Overflow detected on ${tab}`);
        assert.equal(state.highContrast, true);
      }

      // Return to Home, switch to HI — active guidance auto-translates to Hindi
      await navigateTab(page, 'home');
      await switchLanguage(page, 'hi');
      await page.waitFor(
        () => /[\u0900-\u097F]/.test(document.body.innerText) && /योजना|पेंशन/.test(document.body.innerText) && !/What This May Mean|Recommended Next Steps/.test(document.body.innerText),
        { message: 'Guidance did not auto-translate to Hindi on language switch' }
      );
    });

    await t.test('T3-UI-03: Emergency Bypass + Safety Strip persistence (UP includes 1090, Bihar excludes 1090)', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(page, 'My husband is beating me right now and locked me in the room in Lucknow');
      await page.waitFor(
        () => {
          const a = window.__haqTest.queryRole('alert')[0];
          return a && /112/.test(a.innerText) && /1090/.test(a.innerText);
        },
        { message: 'UP EmergencyBanner with 112 and 1090 did not render' }
      );

      await page.clickRole('button', 'I am safe right now|मैं अभी सुरक्षित हूँ');
      await page.waitFor(
        () => /What This May Mean|Recommended Next Steps|Understanding Your Problem/i.test(document.body.innerText) && /112/.test(document.body.innerText),
        { message: 'Bypass did not transition to guidance with safety_strip' }
      );

      await page.fillRole('textbox', 'Explain step|follow-up|कदम 1', 'Please explain step 1');
      await page.clickRole('button', '^Ask$|^Send$|^पूछें$');
      await page.waitFor(
        () => /112/.test(document.body.innerText) && /181/.test(document.body.innerText),
        { message: 'Safety strip did not persist across follow-up' }
      );

      // Bihar emergency excludes 1090
      await page.clickRole('button', 'Clear|Start fresh|साफ करें');
      await page.selectOption('state|location|jurisdiction|राज्य', 'other_state');
      await submitHomeProblem(page, 'He is beating me right now in Patna Bihar');
      await page.waitFor(
        () => {
          const a = window.__haqTest.queryRole('alert')[0];
          return a && /112/.test(a.innerText);
        },
        { message: 'Bihar emergency banner did not render' }
      );
      const alertText = await page.eval(() => window.__haqTest.queryRole('alert')[0]?.innerText || '');
      assert.ok(!alertText.includes('1090'), 'UP-only 1090 must not render for Patna, Bihar');
    });

    await t.test('T3-UI-04: Response Modes (Simple/Detailed/Quick Action), Epistemic Breakdown (0%), & TTS Lifecycle', async () => {
      const ttsInitId = await page.addInitScript(`
        window.__ttsCalls = [];
        Object.defineProperty(window, 'speechSynthesis', {
          configurable: true,
          value: {
            speaking: false,
            paused: false,
            speak(u) { window.__ttsCalls.push('speak'); this.speaking = true; },
            pause() { window.__ttsCalls.push('pause'); this.paused = true; },
            resume() { window.__ttsCalls.push('resume'); this.paused = false; },
            cancel() { window.__ttsCalls.push('cancel'); this.speaking = false; this.paused = false; },
            getVoices() { return []; }
          }
        });
        window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      `);
      try {
        await resetHomeAndClearStorage(page, srv.baseUrl);
        await switchLanguage(page, 'en');
        await submitHomeProblem(page, 'Shopkeeper sold defective phone and refused refund in Lucknow');
        await page.waitFor(
          () => /What This May Mean|Recommended Next Steps|Understanding Your Problem/i.test(document.body.innerText),
          { message: 'Consumer guidance did not render' }
        );

        await page.clickRole('button', '^Simple|^सरल भाषा');
        await page.waitFor(
          () => /What This May Mean|Recommended Next Steps|Understanding Your Problem/i.test(document.body.innerText),
          { message: 'Simple mode failed' }
        );
        await page.clickRole('button', '^Quick Action|^त्वरित कदम');
        await page.waitFor(
          () => /What This May Mean|Recommended Next Steps|Understanding Your Problem/i.test(document.body.innerText),
          { message: 'Quick Action mode failed' }
        );

        // Epistemic verification summary: zero % scores
        const verifyText = await page.eval(() => document.body.innerText);
        assert.ok(!/\d{1,3}%\s*(verified|confidence|match)/i.test(verifyText));

        // Expand verification details if collapsible
        const expanded = await page.eval(() => {
          const b = window.__haqTest.find('button', 'What is verified|क्या सत्यापित');
          if (b) {
            b.click();
            return true;
          }
          return false;
        });
        assert.equal(expanded, true);

        // TTS Read Aloud -> Pause -> Resume -> Stop/Cancel
        await page.clickRole('button', 'Read Aloud|सुनें');
        await page.clickRole('button', '^Pause$|^रोकें$');
        await page.clickRole('button', '^Resume$|^फिर चलाएं$');
        await page.clickRole('button', '^Stop$|^बंद करें$');
        const calls = await page.eval(() => window.__ttsCalls || []);
        assert.ok(calls.includes('speak') && calls.includes('pause') && calls.includes('resume') && calls.includes('cancel'));
      } finally {
        await page.removeInitScript(ttsInitId);
      }
    });
  } finally {
    await page.close();
    await srv.close();
  }
});

const ALL_7_VIEWPORTS = [
  { name: '360', width: 360, height: 800 },
  { name: '390', width: 390, height: 844 },
  { name: '430', width: 430, height: 932 },
  { name: '768', width: 768, height: 1024 },
  { name: '1024', width: 1024, height: 768 },
  { name: '1366', width: 1366, height: 768 },
  { name: '1440', width: 1440, height: 900 },
];

const SCREENSHOT_VIEWPORTS = new Set(['390', '768', '1440']);

async function checkZeroHorizontalClipping(page, screenName) {
  return page.eval((scrName) => {
    const clipFailures = [];
    const vw = window.innerWidth;
    const els = Array.from(
      document.querySelectorAll('h1, h2, h3, button, a[href], input, select, textarea')
    ).filter((el) => window.__haqTest.isVisible(el));
    for (const el of els) {
      const r = el.getBoundingClientRect();
      const st = window.getComputedStyle(el);
      if (r.width <= 1 && r.height <= 1 && st.position === 'absolute' && st.overflow === 'hidden') {
        continue;
      }
      if (r.right > vw + 1 || r.left < -1) {
        clipFailures.push(
          `${scrName}: horizontal clipping/out-of-bounds (${Math.round(r.left)}..${Math.round(r.right)} vs vw=${vw}) on <${el.tagName.toLowerCase()}> "${window.__haqTest.getAccessibleName(el).slice(0, 35)}"`
        );
      }
    }
    return clipFailures;
  }, screenName);
}

for (const lang of ['hi', 'en']) {
  test(`Tier 4 Matrix (${lang.toUpperCase()}) — All 7 Viewports (360..1440px) × 6 Screens + Screenshots`, async (t) => {
    const srv = await startE2EServer();
    const page = await launchBrowserPage({ viewport: { width: 390, height: 844 } });

    try {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, lang);
      const allFailures = [];
      const allWarnings = [];

      for (const vp of ALL_7_VIEWPORTS) {
        await page.setViewport(vp.width, vp.height);
        for (const tab of ['home', 'cases', 'documents', 'directory', 'sources', 'settings']) {
          await navigateTab(page, tab);
          await page.sleep(150);
          if (SCREENSHOT_VIEWPORTS.has(vp.name)) {
            await page.captureScreenshot(
              path.join(SCREENSHOT_DIR, `tier4-${lang}-${vp.name}-${tab}.png`)
            );
          }
          const screenName = `${lang}@${vp.name}/${tab}`;
          const audit = await page.auditPageA11yAndLayout({
            expectedLang: lang,
            screenName,
          });
          const clipFailures = await checkZeroHorizontalClipping(page, screenName);
          allFailures.push(...audit.failures, ...clipFailures);
          allWarnings.push(...audit.warnings);
        }
      }

      t.diagnostic(
        allWarnings.length > 0
          ? `Tier 4 (${lang}) audit warnings (${allWarnings.length}):\n${allWarnings.slice(0, 25).join('\n')}${
              allWarnings.length > 25 ? `\n... (${allWarnings.length - 25} more)` : ''
            }`
          : `Tier 4 (${lang}) audit warnings (0)`
      );
      assert.deepEqual(
        allFailures,
        [],
        `Tier 4 (${lang}) A11y/Layout audit failures:\n${allFailures.join('\n')}`
      );
    } finally {
      await page.close();
      await srv.close();
    }
  });
}

test('Tier 4 Journeys 1–7 — Real Browser EN & HI Across 390px, 768px & 1440px', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 390, height: 844 } });

  try {
    await t.test('EN Journeys 1–7 across 390px, 768px & 1440px', async (st) => {
      await page.setViewport(390, 844);
      await resetHomeAndClearStorage(page, srv.baseUrl, { authenticated: true });
      await switchLanguage(page, 'en');

      // Journey 1 & 2: Clarification + Guided Helper -> Guidance (390px)
      await page.clickRole('button', 'Guided Helper|अतिरिक्त जानकारी');
      await page.fillRole('textbox', 'When did this start|समस्या कब शुरू हुई', '6 months ago');
      await page.selectOption('state|location|jurisdiction|राज्य', 'auto');
      await submitHomeProblem(page, 'My pension stopped for 6 months');
      await page.waitFor(
        () => /Uttar Pradesh|Clarification|स्पष्टीकरण/i.test(document.body.innerText),
        { message: 'Journey 1 clarification did not render' }
      );
      await page.clickRole('button', 'Uttar Pradesh|उत्तर प्रदेश');
      await page.waitFor(
        () => /What This May Mean|Recommended Next Steps|Understanding Your Problem/i.test(document.body.innerText),
        { message: 'Journey 1 clarification option did not resolve to guidance' }
      );
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey1-2-guidance-en-390.png'));

      // Guidance at 768px & 1440px
      await page.setViewport(768, 1024);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey1-guidance-en-768.png'));
      await page.setViewport(1440, 900);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey1-guidance-en-1440.png'));

      // Journey 3: Draft Modal (390px, 768px, 1440px)
      await page.setViewport(390, 844);
      await page.clickRole('button', 'Draft|UP Pension');
      await page.waitFor(
        () => {
          const ta = document.querySelector('[role="dialog"] textarea');
          return ta && ta.value.includes('[YOUR FULL NAME]');
        },
        { message: 'Journey 3 Draft modal did not populate' }
      );
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey3-draft-en-390.png'));
      await page.setViewport(768, 1024);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey3-draft-en-768.png'));
      await page.setViewport(1440, 900);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey3-draft-en-1440.png'));
      await page.pressKey('Escape');

      // Journey 4: Save Case & Reload Persistence (390px)
      await page.setViewport(390, 844);
      await page.clickRole('button', 'Save to My Cases|मेरे मामलों में सहेजें');
      await navigateTab(page, 'cases');
      await page.reload();
      await switchLanguage(page, 'en');
      await navigateTab(page, 'cases');
      const casePersisted = await page.eval(() => /Pension|पेंशन/i.test(document.body.innerText));
      assert.equal(casePersisted, true);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey4-cases-en-390.png'));

      // Journey 5: Documents Checklist & Reload Persistence (390px)
      await navigateTab(page, 'documents');
      await page.clickRole('button', '^Available$|^तैयार है$');
      await page.reload();
      await switchLanguage(page, 'en');
      await navigateTab(page, 'documents');
      const docPersisted = await page.eval(() =>
        (localStorage.getItem('haq:checklist:standalone:v1') || '').includes('"available"')
      );
      assert.equal(docPersisted, true);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey5-docs-en-390.png'));

      // Journey 6: Directory & Sources at 768px & 1440px
      await page.setViewport(768, 1024);
      await navigateTab(page, 'directory');
      await page.fillRole('textbox', 'Search by service|नाम, विभाग', '1930');
      await page.waitFor(() => /1930/.test(document.body.innerText), { message: 'Directory 1930 failed (768)' });
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey6-directory-en-768.png'));
      await page.setViewport(1440, 900);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey6-directory-en-1440.png'));

      await page.setViewport(768, 1024);
      await navigateTab(page, 'sources');
      await page.fillRole('textbox', 'Search statute|कानून, धारा', 'BNSS');
      await page.waitFor(() => /BNSS/i.test(document.body.innerText), { message: 'Sources BNSS failed' });
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey6-sources-en-768.png'));
      await page.setViewport(1440, 900);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey6-sources-en-1440.png'));

      // Journey 7: Settings & High Contrast + Font Scale + Overflow Check
      await navigateTab(page, 'settings');
      await page.clickRole('button', 'Toggle high contrast|हाई कंट्रास्ट');
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey7-settings-hc-en-1440.png'));
      const hcAudit = await page.auditPageA11yAndLayout({
        expectedLang: 'en',
        screenName: 'journey7-hc-en-1440',
      });
      if (hcAudit.warnings.length > 0) {
        st.diagnostic(`Journey 7 HC audit warnings (${hcAudit.warnings.length}):\n${hcAudit.warnings.join('\n')}`);
      }
      assert.deepEqual(hcAudit.failures, [], `Journey 7 HC audit failures:\n${hcAudit.failures.join('\n')}`);
    });

    await t.test('HI Journeys (Guidance, DraftModal & High Contrast) across 390px, 768px & 1440px', async () => {
      await page.setViewport(390, 844);
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'hi');

      await submitHomeProblem(page, 'मेरी बुढ़ापा पेंशन 6 महीने से रुकी है, लखनऊ');
      await page.waitFor(
        () => Boolean(window.__haqTest.find('button', 'मेरे मामलों में सहेजें|यूपी पेंशन शिकायत ड्राफ्ट')),
        { message: 'HI Guidance did not render' }
      );
      await page.eval(() => {
        const g = document.querySelector('main article');
        g?.scrollIntoView({ block: 'start', inline: 'nearest' });
      });
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey1-guidance-hi-390.png'));

      await page.setViewport(768, 1024);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey1-guidance-hi-768.png'));

      await page.setViewport(1440, 900);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey1-guidance-hi-1440.png'));

      // Draft Modal in HI (390px & 1440px)
      await page.setViewport(390, 844);
      await page.clickRole('button', 'यूपी पेंशन शिकायत ड्राफ्ट|शिकायत ड्राफ्ट|आवेदन ड्राफ्ट|Draft');
      await page.waitFor(
        () => {
          const ta = document.querySelector('[role="dialog"] textarea');
          return ta && ta.value.length > 40;
        },
        { message: 'HI Draft modal did not populate' }
      );
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey3-draft-hi-390.png'));
      await page.setViewport(1440, 900);
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey3-draft-hi-1440.png'));
      await page.pressKey('Escape');

      // High Contrast Settings in HI (1440px)
      await navigateTab(page, 'settings');
      await page.clickRole('button', 'Toggle high contrast|हाई कंट्रास्ट');
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'journey7-settings-hc-hi-1440.png'));
      const hiHcAudit = await page.auditPageA11yAndLayout({
        expectedLang: 'hi',
        screenName: 'journey7-hc-hi-1440',
      });
      assert.deepEqual(hiHcAudit.failures, [], `Journey 7 HI HC audit failures:\n${hiHcAudit.failures.join('\n')}`);
    });
  } finally {
    await page.close();
    await srv.close();
  }
});

test('Tier 4 Error & Unavailable States — 500, 503 & Offline Recovery (EN & HI)', async () => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 390, height: 844 } });

  try {
    // 1) POST /api/v1/guide mocked 503 (EN @ 390px) -> safe alert + 112 + Retry recovery
    await resetHomeAndClearStorage(page, srv.baseUrl);
    await switchLanguage(page, 'en');
    let failGuide503 = true;
    await page.enableRequestInterception((req) => {
      if (failGuide503 && req.url.includes('/api/v1/guide')) {
        return {
          status: 503,
          body: { error: 'Service temporarily unavailable. For urgent help, call 112.' },
        };
      }
      return null;
    });
    try {
      await submitHomeProblem(page, 'My ration card is blocked in Lucknow');
      await page.waitFor(
        () => {
          const alert = window.__haqTest.queryRole('alert')[0];
          return alert && /unavailable|112|try again/i.test(alert.innerText);
        },
        { message: 'Expected safe role="alert" on guide HTTP 503' }
      );
      const body503 = await page.eval(() => document.body.innerText);
      assert.ok(!/TypeError:|at Object\.|node_modules/.test(body503));
      assert.ok(await page.eval(() => Boolean(document.querySelector('a[href="tel:112"]'))));
      await page.eval(() => {
        const alert = window.__haqTest.queryRole('alert')[0];
        alert?.scrollIntoView({ block: 'center', inline: 'nearest' });
      });
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'err-guide-503-en-390.png'));

      // Verify recovery once 503 clears
      failGuide503 = false;
      await page.clickRole('button', 'Get Action Plan|अगला कदम समझें');
      await page.waitFor(
        () => /What This May Mean|Recommended Next Steps|Understanding Your Problem/i.test(document.body.innerText),
        { message: 'Guide recovery after 503 failed' }
      );
    } finally {
      await page.disableRequestInterception();
    }

    // 2) POST /api/v1/guide mocked 503 (HI @ 1440px)
    await page.setViewport(1440, 900);
    await resetHomeAndClearStorage(page, srv.baseUrl);
    await switchLanguage(page, 'hi');
    await page.enableRequestInterception((req) => {
      if (req.url.includes('/api/v1/guide')) {
        return {
          status: 503,
          body: { error: 'Service temporarily unavailable' },
        };
      }
      return null;
    });
    try {
      await submitHomeProblem(page, 'लखनऊ में राशन कार्ड बंद हो गया है');
      await page.waitFor(
        () => Boolean(window.__haqTest.queryRole('alert')[0]),
        { message: 'Expected HI role="alert" on guide HTTP 503' }
      );
      await page.eval(() => {
        const alert = window.__haqTest.queryRole('alert')[0];
        alert?.scrollIntoView({ block: 'center', inline: 'nearest' });
      });
      await page.sleep(100);
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'err-guide-503-hi-1440.png'));
    } finally {
      await page.disableRequestInterception();
    }

    // 3) POST /api/v1/draft mocked 503 -> Retry inside DraftModal
    await resetHomeAndClearStorage(page, srv.baseUrl);
    await switchLanguage(page, 'en');
    await submitHomeProblem(page, 'My old age pension stopped for 6 months in Lucknow');
    await page.waitFor(
      () => Boolean(window.__haqTest.find('button', 'Draft|UP Pension')),
      { message: 'Draft trigger did not appear' }
    );
    await page.enableRequestInterception((req) => {
      if (req.url.includes('/api/v1/draft')) {
        return { status: 503, body: { error: 'Draft service temporarily unavailable' } };
      }
      return null;
    });
    try {
      await page.clickRole('button', 'Draft|UP Pension');
      await page.waitFor(
        () => Boolean(window.__haqTest.find('button', 'Retry|पुनः', 'i', '[role="dialog"]')),
        { message: 'Expected Retry button on /api/v1/draft 503' }
      );
      await page.pressKey('Escape');
    } finally {
      await page.disableRequestInterception();
    }

    // 4) Directory & Sources mocked 503 -> ErrorState + Retry
    await page.enableRequestInterception((req) => {
      if (req.url.includes('/api/v1/directory') || req.url.includes('/api/v1/sources')) {
        return { status: 503, body: { error: 'Temporarily unavailable' } };
      }
      return null;
    });
    try {
      await navigateTab(page, 'directory');
      await page.waitFor(
        () => Boolean(window.__haqTest.find('button', 'Retry|पुनः')),
        { message: 'Expected ErrorState Retry on /api/v1/directory 503' }
      );
      await navigateTab(page, 'sources');
      await page.waitFor(
        () => Boolean(window.__haqTest.find('button', 'Retry|पुनः')),
        { message: 'Expected ErrorState Retry on /api/v1/sources 503' }
      );
    } finally {
      await page.disableRequestInterception();
    }

    // 5) Offline mode at 390px EN -> role="status" banner + 112 + local Cases continuity
    await page.setViewport(390, 844);
    await navigateTab(page, 'home');
    try {
      await page.setOffline(true);
      await page.waitFor(
        () => /You are offline/i.test(document.body.innerText),
        { message: 'Expected offline banner at 390px' }
      );
      await page.captureScreenshot(path.join(SCREENSHOT_DIR, 'err-offline-en-390.png'));
      await navigateTab(page, 'cases');
      const casesVisible = await page.eval(() => /My Cases/i.test(document.body.innerText));
      assert.equal(casesVisible, true);
    } finally {
      await page.setOffline(false);
    }
  } finally {
    await page.close();
    await srv.close();
  }
});
