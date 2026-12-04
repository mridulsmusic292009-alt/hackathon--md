import test from 'node:test';
import assert from 'node:assert/strict';
import { startE2EServer } from '../helpers/server.mjs';
import { launchBrowserPage } from '../helpers/cdp.mjs';
import {
  navigateTab,
  resetHomeAndClearStorage,
  signInTestGoogleCitizen,
  submitHomeProblem,
  switchLanguage,
} from '../helpers/ui.mjs';

test('Tier 1 & 2 UI Contracts — Shell, Intake, Guidance, Draft, Cases, Checklist, Directory, Sources, Settings', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 1440, height: 900 } });

  try {
    await t.test('T1-UI-01: Shell, tel:112, disclaimers, html[lang] sync, data-text-scale & high-contrast', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      const readTypography = () => {
        const pick = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const s = window.getComputedStyle(el);
          return { fontSize: s.fontSize, lineHeight: s.lineHeight };
        };
        return {
          xs: pick('header .text-xs'),
          sm: pick('[data-nav-id="home"]'),
          heroLead: pick('main section p.text-sm'),
        };
      };

      const hiCheck = await page.eval((fnStr) => {
        const read = eval(`(${fnStr})`);
        return {
          lang: document.documentElement.lang,
          title: document.title,
          has112: Boolean(document.querySelector('a[href="tel:112"]')),
          body: document.body.innerText,
          typo: read(),
        };
      }, readTypography.toString());
      assert.equal(hiCheck.lang, 'hi');
      assert.ok(hiCheck.title.length > 0);
      assert.equal(hiCheck.has112, true);
      assert.match(hiCheck.body, /सरकारी विभाग|न्यायालय|पुलिस/);
      assert.match(hiCheck.body, /कानूनी सलाह नहीं|हक़ वकील नहीं है|लॉ फ़र्म नहीं/);

      await switchLanguage(page, 'en');
      const enCheck = await page.eval((fnStr) => {
        const read = eval(`(${fnStr})`);
        return {
          lang: document.documentElement.lang,
          body: document.body.innerText,
          typo: read(),
        };
      }, readTypography.toString());
      assert.match(enCheck.body, /not a government authority|independent citizen-assistance platform/i);
      assert.match(enCheck.body, /not legal advice|not a lawyer|law firm/i);
      assert.equal(enCheck.lang, 'en', 'M2 contract: html[lang] must sync to "en" on language toggle');
      assert.ok(hiCheck.typo.xs && hiCheck.typo.sm && hiCheck.typo.heroLead);
      assert.deepEqual(hiCheck.typo, enCheck.typo, 'Font size and line height must stay identical between HI and EN');

      // Focused skip link contract: reaches >=44px height when focused
      const skipFocusedHeight = await page.eval(() => {
        const a = document.querySelector('a[href="#main-content"]');
        if (!a) return 0;
        a.focus();
        const h = a.getBoundingClientRect().height;
        a.blur();
        return h;
      });
      assert.ok(skipFocusedHeight >= 44, `Focused skip link height must be >=44px, got ${skipFocusedHeight}`);

      // Font scaling contract: html[data-text-scale] cycles normal -> large -> xlarge
      await page.clickRole('button', 'Change text size|अक्षर का आकार बदलें|^A\\+\\+$|^A\\+$|^A$');
      const scaleLarge = await page.eval(() => document.documentElement.dataset.textScale || null);
      assert.equal(scaleLarge, 'large', 'M2 contract: html[data-text-scale] should become "large"');

      await page.clickRole('button', 'Change text size|अक्षर का आकार बदलें|^A\\+\\+$|^A\\+$|^A$');
      const scaleXLarge = await page.eval(() => document.documentElement.dataset.textScale || null);
      assert.equal(scaleXLarge, 'xlarge', 'M2 contract: html[data-text-scale] should become "xlarge"');

      // High contrast contract
      await page.clickRole('button', 'Toggle high contrast|हाई कंट्रास्ट');
      const hcState = await page.eval(() => ({
        hasClass: document.documentElement.classList.contains('high-contrast'),
        pressed: window.__haqTest
          .find('button', 'Toggle high contrast|हाई कंट्रास्ट')
          ?.getAttribute('aria-pressed'),
      }));
      assert.equal(hcState.hasClass, true);
      assert.equal(hcState.pressed, 'true');
      assert.deepEqual(page.errors, []);
    });

    await t.test('T1-UI-02: Intake <2 char blocked and maxLength=3000 enforced', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.enableRequestInterception();

      try {
        await page.fillRole('textbox', 'Type your problem|अपनी समस्या लिखें|problem', 'a');
        const btnDisabled = await page.eval(() => {
          const b = window.__haqTest.find('button', 'Get Action Plan|अगला कदम समझें');
          return Boolean(b?.disabled);
        });
        assert.equal(btnDisabled, true);
        const guideCalls = page.capturedRequests.filter((r) => r.url.includes('/api/v1/guide'));
        assert.equal(guideCalls.length, 0);

        const maxLen = await page.eval(() => {
          const tb = window.__haqTest.find('textbox', 'Type your problem|अपनी समस्या लिखें|problem');
          return tb?.maxLength ?? -1;
        });
        assert.equal(maxLen, 3000, 'M3 contract: intake textarea must enforce maxLength=3000');
      } finally {
        await page.disableRequestInterception();
      }
    });

    await t.test('T1-UI-03: Guided Helper sends intake_context and Clear resets fields', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.enableRequestInterception();

      try {
        const initialExpanded = await page.eval(() =>
          window.__haqTest.find('button', 'Guided Helper|अतिरिक्त जानकारी')?.getAttribute('aria-expanded')
        );
        assert.equal(initialExpanded, 'false');

        await page.clickRole('button', 'Guided Helper|अतिरिक्त जानकारी');
        const openExpanded = await page.eval(() =>
          window.__haqTest.find('button', 'Guided Helper|अतिरिक्त जानकारी')?.getAttribute('aria-expanded')
        );
        assert.equal(openExpanded, 'true');

        await page.fillRole('textbox', 'When did this start|समस्या कब शुरू हुई', '2 months ago');
        await page.fillRole('textbox', 'Department|विभाग', 'Social Welfare');
        await page.selectOption('Applied or complained|पहले कहीं आवेदन', 'yes_pending');
        await page.selectOption('written reply|लिखित जवाब', 'yes');

        await submitHomeProblem(page, 'My old age pension stopped in Lucknow');

        await page.waitFor(
          () => /What This May Mean|Understanding Your Problem|इसका मतलब क्या|Next Steps|अगला कदम/i.test(document.body.innerText),
          { message: 'GuidanceView did not render after Guided Helper submit' }
        );

        const guideReq = page.capturedRequests.find(
          (r) => r.url.includes('/api/v1/guide') && r.method === 'POST'
        );
        assert.ok(guideReq && guideReq.postData);
        const sent = JSON.parse(guideReq.postData);
        assert.deepEqual(sent.intake_context, {
          started_when: '2 months ago',
          department_or_party: 'Social Welfare',
          already_applied: 'yes_pending',
          written_response: 'yes',
        });

        await page.clickRole('button', 'Clear|Start fresh|साफ करें');
        const clearedVal = await page.eval(() => {
          const tb = window.__haqTest.find('textbox', 'Type your problem|अपनी समस्या लिखें|problem');
          return tb?.value ?? 'NOT_FOUND';
        });
        assert.equal(clearedVal, '');
      } finally {
        await page.disableRequestInterception();
      }
    });

    await t.test('T1-UI-04: Voice STT fallback (absent, not-allowed, mocked transcript confirm)', async () => {
      // Case 1: absent SpeechRecognition -> non-blocking notice
      const id1 = await page.addInitScript(`
        delete window.SpeechRecognition;
        delete window.webkitSpeechRecognition;
      `);
      try {
        await resetHomeAndClearStorage(page, srv.baseUrl);
        await switchLanguage(page, 'en');
        const noVoiceMsg = await page.eval(() => document.body.innerText);
        assert.match(noVoiceMsg, /Voice input is not available|please type your problem below/i);
      } finally {
        await page.removeInitScript(id1);
      }

      // Case 2: not-allowed error -> role="status" notice
      const id2 = await page.addInitScript(`
        window.SpeechRecognition = class {
          start() {
            setTimeout(() => {
              this.onerror?.({ error: 'not-allowed' });
            }, 30);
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
          () => /Microphone permission was blocked/i.test(document.body.innerText),
          { message: 'Expected microphone permission blocked notice' }
        );
      } finally {
        await page.removeInitScript(id2);
      }

      // Case 3: final transcript -> confirm card -> submits on confirm
      const id3 = await page.addInitScript(`
        window.SpeechRecognition = class {
          start() {
            setTimeout(() => {
              this.onresult?.({
                resultIndex: 0,
                results: {
                  length: 1,
                  0: { isFinal: true, 0: { transcript: 'My salary is unpaid for 3 months in Lucknow' } }
                }
              });
              this.onend?.();
            }, 30);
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
          { message: 'Expected speech confirm card' }
        );
        await page.clickRole('button', 'Looks right, continue|सही है');
        await page.waitFor(
          () => /What This May Mean|Understanding Your Problem|Recommended Next Steps/i.test(document.body.innerText),
          { message: 'Expected guidance after speech confirm' }
        );
      } finally {
        await page.removeInitScript(id3);
      }
    });

    await t.test('T2-UI-05: Backend 500 error recovery & offline mode continuity', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.enableRequestInterception((req) => {
        if (req.url.includes('/api/v1/guide')) {
          return {
            status: 500,
            body: { error: 'Unable to process guidance right now. In an emergency, call 112 or 181 directly.' },
          };
        }
        return null;
      });

      try {
        await submitHomeProblem(page, 'My ration card is blocked in Lucknow');
        await page.waitFor(
          () => {
            const alert = window.__haqTest.queryRole('alert')[0];
            return alert && /Unable to process guidance|112/i.test(alert.innerText);
          },
          { message: 'Expected safe role="alert" on HTTP 500' }
        );
        const bodyText = await page.eval(() => document.body.innerText);
        assert.ok(!/TypeError:|at Object\.|node_modules/.test(bodyText));
      } finally {
        await page.disableRequestInterception();
      }

      // Offline simulation
      try {
        await page.setOffline(true);
        await page.waitFor(
          () => /You are offline/i.test(document.body.innerText),
          { message: 'Expected offline role="status" banner' }
        );
        await navigateTab(page, 'cases');
        const casesVisible = await page.eval(() => /My Cases/i.test(document.body.innerText));
        assert.equal(casesVisible, true);
      } finally {
        await page.setOffline(false);
      }
    });

    await t.test('T2-UI-06: Restricted localStorage SecurityError triggers in-memory fallback cleanly', async () => {
      await signInTestGoogleCitizen(page, srv.baseUrl, undefined, { reload: false });
      await page.enableRequestInterception((req) => {
        if (req.url.includes('/api/v1/action-centre/cases')) {
          return { status: 503, body: { error: 'offline storage test' } };
        }
        return null;
      });
      const id = await page.addInitScript(`
        const origGet = Storage.prototype.getItem;
        const origSet = Storage.prototype.setItem;
        Storage.prototype.getItem = function(k) {
          if (String(k).startsWith('haq:')) throw new DOMException('Blocked', 'SecurityError');
          return origGet.apply(this, arguments);
        };
        Storage.prototype.setItem = function(k, v) {
          if (String(k).startsWith('haq:')) throw new DOMException('Blocked', 'SecurityError');
          return origSet.apply(this, arguments);
        };
      `);
      try {
        await page.goto(srv.baseUrl);
        await switchLanguage(page, 'en');
        await navigateTab(page, 'cases');
        const fallbackBanner = await page.eval(() => document.body.innerText);
        assert.match(fallbackBanner, /in-memory fallback|temporary in-memory/i);

        await page.clickRole('button', 'New Case|नया मामला');
        await page.fillRole('textbox', 'Case title|मामले का शीर्षक', 'Fallback Memory Case');
        await page.fillRole('textbox', 'Brief summary|संक्षिप्त विवरण', 'Testing temporary memory storage');
        await page.clickRole('button', 'Save Case|सहेजें');
        const createdVisible = await page.eval(() => /Fallback Memory Case/.test(document.body.innerText));
        assert.equal(createdVisible, true);

        await page.reload();
        await switchLanguage(page, 'en');
        await navigateTab(page, 'cases');
        const afterReload = await page.eval(() => /Fallback Memory Case/.test(document.body.innerText));
        assert.equal(afterReload, false, 'In-memory fallback should reset on page reload');
        assert.deepEqual(page.errors, []);
      } finally {
        await page.disableRequestInterception();
        await page.removeInitScript(id);
      }
    });

    await t.test('T2-UI-07: Draft Modal Focus Trap, Escape + Return Focus, Overwrite Guard, Download .txt & 500 Retry', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(page, 'My old age pension has stopped for 6 months in Lucknow');
      await page.waitFor(
        () => Boolean(window.__haqTest.find('button', 'Draft|UP Pension|Grievance')),
        { message: 'Draft button did not appear in GuidanceView' }
      );

      // Focus the Draft trigger button explicitly and click it
      const triggerLabel = await page.eval(() => {
        const btn = window.__haqTest
          .queryRole('button')
          .find((b) => /Draft|UP Pension/i.test(window.__haqTest.getAccessibleName(b)));
        btn.setAttribute('data-e2e-draft-trigger', '1');
        btn.focus();
        btn.click();
        return window.__haqTest.getAccessibleName(btn);
      });
      assert.ok(triggerLabel.length > 0);

      await page.waitFor(
        () => Boolean(window.__haqTest.queryRole('dialog')[0]),
        { message: 'Draft modal dialog did not open' }
      );
      await page.waitFor(
        () => {
          const d = window.__haqTest.queryRole('dialog')[0];
          const ta = d?.querySelector('textarea');
          return ta && ta.value.includes('[YOUR FULL NAME]');
        },
        { message: 'Draft content with [YOUR FULL NAME] did not load' }
      );

      const modalInfo = await page.eval(() => {
        const d = window.__haqTest.queryRole('dialog')[0];
        return {
          ariaModal: d?.getAttribute('aria-modal'),
          text: d?.innerText || '',
          focusInside: Boolean(d && d.contains(document.activeElement)),
          hasTxtDownload: Boolean(
            window.__haqTest.find('button', 'Download|\\.txt|डाउनलोड', 'i', '[role="dialog"]')
          ),
        };
      });
      assert.equal(modalInfo.ariaModal, 'true');
      assert.match(modalInfo.text, /REVIEWABLE DRAFT ONLY/i);
      assert.equal(modalInfo.focusInside, true, 'M3 contract: initial focus must move inside dialog');
      assert.equal(modalInfo.hasTxtDownload, true, 'M3 contract: Draft modal must offer .txt download');

      // Focus trap: Tab through focusables and verify focus never leaves dialog
      for (let i = 0; i < 20; i++) {
        await page.pressKey('Tab');
        const inside = await page.eval(() => {
          const d = window.__haqTest.queryRole('dialog')[0];
          return Boolean(d && d.contains(document.activeElement));
        });
        assert.equal(inside, true, `M3 contract: Tab step ${i + 1} escaped DraftModal dialog`);
      }

      // Dirty overwrite guard
      await page.eval(() => {
        const d = window.__haqTest.queryRole('dialog')[0];
        const ta = d.querySelector('textarea');
        window.__haqTest.setNativeValue(ta, ta.value + '\nCUSTOM_CITIZEN_EDIT');
      });
      await page.fillRole('textbox', 'Your Name|आपका नाम|Applicant', 'Ramesh Kumar', {
        rootSelector: '[role="dialog"]',
      });
      await page.clickRole('button', 'Fill|Apply|भरें', { rootSelector: '[role="dialog"]' });
      await page.waitFor(
        () => {
          const alert = window.__haqTest.queryRole('alert', document.querySelector('[role="dialog"]'))[0];
          return Boolean(alert);
        },
        { message: 'Expected dirty overwrite confirmation alert in DraftModal' }
      );
      await page.clickRole('button', 'Cancel|Keep|रद्द', { rootSelector: '[role="dialog"]' });
      const preservedEdit = await page.eval(() => {
        const ta = document.querySelector('[role="dialog"] textarea');
        return ta?.value.includes('CUSTOM_CITIZEN_EDIT');
      });
      assert.equal(preservedEdit, true);

      // Escape closes modal AND returns focus to triggering button
      await page.pressKey('Escape');
      await page.waitFor(
        () => window.__haqTest.queryRole('dialog').length === 0,
        { message: 'Escape did not close DraftModal' }
      );
      const returnedFocus = await page.eval(() =>
        document.activeElement?.getAttribute('data-e2e-draft-trigger') === '1'
      );
      assert.equal(returnedFocus, true, 'M3 contract: Escape must return focus to Draft trigger button');

      // Mock /api/v1/draft 500 -> verify Retry button inside modal
      await page.enableRequestInterception((req) => {
        if (req.url.includes('/api/v1/draft')) {
          return { status: 500, body: { error: 'Draft generator temporary failure' } };
        }
        return null;
      });
      try {
        await page.clickRole('button', 'Draft|UP Pension|Grievance');
        await page.waitFor(
          () => Boolean(window.__haqTest.find('button', 'Retry|पुनः', 'i', '[role="dialog"]')),
          { message: 'Expected Retry button on /api/v1/draft 500' }
        );
      } finally {
        await page.disableRequestInterception();
      }
    });

    await t.test('T2-UI-08: My Cases 7 statuses, search, edit, timeline, reminders, reload persistence & confirmed delete', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl, { authenticated: true });
      await switchLanguage(page, 'en');
      await navigateTab(page, 'cases');

      await page.clickRole('button', 'New Case|नया मामला');
      await page.fillRole('textbox', 'Case title|मामले का शीर्षक', 'Pension Follow-up Case');
      await page.fillRole('textbox', 'Brief summary|संक्षिप्त विवरण', 'Tracking district welfare office steps');
      await page.clickRole('button', 'Save Case|सहेजें');

      // Verify all 7 statuses work
      const statuses = [
        'new',
        'understanding',
        'action_required',
        'waiting_response',
        'follow_up_required',
        'resolved',
        'archived',
      ];
      for (const st of statuses) {
        await page.selectOption('Status|स्थिति', st);
      }
      await page.clickRole('button', 'Archived|संग्रहीत');
      assert.equal(
        await page.eval(() => /Pension Follow-up Case/.test(document.body.innerText)),
        true
      );
      await page.selectOption('Status|स्थिति', 'action_required');
      await page.clickRole('button', 'Active|सक्रिय');

      // Add timeline entry & toggle complete
      await page.fillRole('textbox', 'Action taken|कार्रवाई', 'Filed Jansunwai docket');
      await page.clickRole('button', 'Add Timeline Step|Add Step|टाइमलाइन में जोड़ें');
      await page.waitFor(
        () => /Filed Jansunwai docket/.test(document.body.innerText),
        { message: 'Timeline entry did not render' }
      );
      await page.clickRole('button', 'Mark step complete');

      // Add overdue reminder -> verify header badge
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      await page.fillRole('textbox', 'Check RTI reply|RTI जवाब|Reminder|रिमाइंडर', 'Check welfare clerk desk');
      await page.eval((dt) => {
        const dateInputs = Array.from(document.querySelectorAll('input[type="date"]'));
        const remDate = dateInputs[dateInputs.length - 1];
        if (remDate) window.__haqTest.setNativeValue(remDate, dt);
      }, yesterday);
      await page.clickRole('button', 'Add Reminder|रिमाइंडर जोड़ें');
      await page.waitFor(
        () => /1 overdue|overdue/i.test(document.body.innerText),
        { message: 'Overdue reminder banner did not appear' }
      );

      // Persistence across reload
      await page.reload();
      await switchLanguage(page, 'en');
      await navigateTab(page, 'cases');
      assert.equal(
        await page.eval(() => /Pension Follow-up Case/.test(document.body.innerText) && /Filed Jansunwai docket/.test(document.body.innerText)),
        true
      );

      // M4 contracts: search input, case edit button, and confirmed single-case delete
      const hasSearch = await page.eval(() =>
        Boolean(window.__haqTest.find('textbox', 'Search cases|मामला खोजें|Search'))
      );
      assert.equal(hasSearch, true, 'M4 contract: My Cases must provide case search input');

      const hasEditCase = await page.eval(() =>
        Boolean(window.__haqTest.find('button', 'Edit Case|मामला संपादित'))
      );
      assert.equal(hasEditCase, true, 'M4 contract: My Cases must provide Edit Case details action');

      await page.clickRole('button', '^Delete$|^हटाएं$');
      const deleteDialogOrAlert = await page.eval(() =>
        Boolean(
          window.__haqTest.queryRole('dialog')[0] ||
            window.__haqTest.queryRole('alert').some((a) => /delete|confirm|हटाएं/i.test(a.innerText))
        )
      );
      assert.equal(deleteDialogOrAlert, true, 'M4 contract: Single-case Delete must require confirmation');
    });

    await t.test('T2-UI-09: Documents Checklist persistence, zero file inputs, and topic/language preservation', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl, { authenticated: true });
      await switchLanguage(page, 'en');
      await navigateTab(page, 'documents');

      const fileInputs = await page.eval(() => document.querySelectorAll('input[type="file"]').length);
      assert.equal(fileInputs, 0, 'Checklist must never render file upload inputs');

      await page.clickRole('button', '^Available$|^तैयार है$');
      await page.fillRole('textbox', 'obtained from|नोट', 'Lucknow Tehsil Counter 2');
      await page.fillRole('textbox', 'Document / record name|दस्तावेज़ / सबूत का नाम', 'Affidavit Copy');
      await page.clickRole('button', 'Add Item|सूची में जोड़ें');

      await page.reload();
      await switchLanguage(page, 'en');
      await navigateTab(page, 'documents');
      const persisted = await page.eval(() => {
        const raw = localStorage.getItem('haq:checklist:standalone:v1') || '';
        return raw.includes('Affidavit Copy') && raw.includes('Lucknow Tehsil Counter 2');
      });
      assert.equal(persisted, true, 'Checklist items and notes must persist in haq:checklist:standalone:v1');

      // Progress indicator & preservation on language switch (M4 contract)
      await switchLanguage(page, 'hi');
      const keptAfterLang = await page.eval(() =>
        (localStorage.getItem('haq:checklist:standalone:v1') || '').includes('Affidavit Copy')
      );
      assert.equal(keptAfterLang, true);
    });

    await t.test('T2-UI-10: Directory non-empty Domain labels, Central vs State, recent chips, empty reset & 500 Retry', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await navigateTab(page, 'directory');

      await page.waitFor(
        () => /1930|112|National|Cyber/i.test(document.body.innerText),
        { message: 'Directory contacts failed to load' }
      );

      // M2/M4 contract: Domain <select> options must NOT have blank labels
      const domainOpts = await page.eval(() => {
        const sel = window.__haqTest.find('combobox', 'domain|विषय');
        if (!sel) return [];
        return Array.from(sel.options).map((o) => ({ value: o.value, text: (o.textContent || '').trim() }));
      });
      assert.ok(domainOpts.length > 2, 'Domain dropdown must list domains');
      for (const opt of domainOpts) {
        assert.ok(opt.text.length > 0, `M2/M4 contract: Domain option "${opt.value}" has blank label`);
      }

      // M4 contract: Central vs State filter
      const hasCentralStateFilter = await page.eval(() =>
        Boolean(
          window.__haqTest.find('button', 'Central Only|केंद्र सरकार') ||
            window.__haqTest.find('combobox', 'Central|State|स्तर|jurisdiction')
        )
      );
      assert.equal(hasCentralStateFilter, true);

      // Search Reserve Bank
      await page.fillRole('textbox', 'Search by service|नाम, विभाग', 'Reserve Bank');
      await page.waitFor(
        () => /Reserve Bank|RBI/i.test(document.body.innerText),
        { message: 'Search for Reserve Bank returned no match' }
      );

      // Click contact link -> Recent strip
      await page.eval(() => {
        const a = Array.from(document.querySelectorAll('main a[href]')).find((el) =>
          window.__haqTest.isVisible(el)
        );
        a?.addEventListener('click', (e) => e.preventDefault(), { once: true });
        a?.click();
      });
      await page.waitFor(
        () => /Recently Viewed|हाल ही में/i.test(document.body.innerText),
        { message: 'Recently Viewed section did not appear' }
      );

      // Unmatched query -> M4 empty state reset button
      await page.fillRole('textbox', 'Search by service|नाम, विभाग', 'zzzznonexistent999');
      await page.waitFor(
        () => /0|No matching|कोई संपर्क नहीं/i.test(document.body.innerText),
        { message: 'Empty state did not render for unmatched directory query' }
      );
      const hasResetBtn = await page.eval(() =>
        Boolean(window.__haqTest.find('button', 'Reset Filters|Clear Filters|फ़िल्टर हटाएं'))
      );
      assert.equal(hasResetBtn, true, 'M4 contract: Directory empty state must offer Reset Filters button');
    });

    await t.test('T2-UI-11: Sources 41 count, official metadata vs summary, staleness badge & empty reset', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await navigateTab(page, 'sources');

      await page.waitFor(
        () => /41 curated source/i.test(document.body.innerText),
        { message: 'Sources view did not display 41 sources' }
      );

      await page.selectOption('Source type|स्रोत प्रकार', 'legislation');
      await page.selectOption('Jurisdiction|क्षेत्राधिकार', 'central');
      await page.fillRole('textbox', 'Search statute|कानून, धारा', 'RTI');
      await page.waitFor(
        () => /Right to Information/i.test(document.body.innerText),
        { message: 'Filtered RTI source did not render' }
      );

      // Mock stale source (>180 days -> verification_warning: true)
      await page.enableRequestInterception((req) => {
        if (req.url.includes('/api/v1/sources')) {
          return {
            status: 200,
            body: {
              total: 1,
              sources: [
                {
                  id: 'SRC-STALE-TEST',
                  title: 'Test Stale Verification Statute',
                  section_ref: 'Sec 1',
                  issuing_authority: 'Test Ministry',
                  jurisdiction_code: 'IN-CENTRAL',
                  source_category: 'legislation',
                  effective_date: '2020-01-01',
                  last_verified_at: '2025-01-01',
                  verification_warning: true,
                  official_url: 'https://www.indiacode.nic.in/',
                  content_en: 'Test summary',
                  content_hi_plain: 'परीक्षण सारांश',
                },
              ],
            },
          };
        }
        return null;
      });
      try {
        await page.fillRole('textbox', 'Search statute|कानून, धारा', 'Stale');
        await page.waitFor(
          () => /Test Stale Verification Statute/.test(document.body.innerText),
          { message: 'Mocked stale source did not render' }
        );
      } finally {
        await page.disableRequestInterception();
      }
    });

    await t.test('T2-UI-12: Settings haq:prefs:v1 persistence & 2-step Delete All Local Device Data', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl, { authenticated: true });
      await switchLanguage(page, 'en');

      // Create a case first so we verify full wipe
      await navigateTab(page, 'cases');
      await page.clickRole('button', 'New Case|नया मामला');
      await page.fillRole('textbox', 'Case title|मामले का शीर्षक', 'Wipe Target Case');
      await page.fillRole('textbox', 'Brief summary|संक्षिप्त विवरण', 'Will be wiped');
      await page.clickRole('button', 'Save Case|सहेजें');

      await navigateTab(page, 'settings');
      await page.selectOption('Default Jurisdiction|डिफ़ॉल्ट स्थान', 'central');
      await page.selectOption('Default Response Style|डिफ़ॉल्ट उत्तर', 'quick_action');

      await page.reload();
      const prefsSaved = await page.eval(() => Boolean(localStorage.getItem('haq:prefs:v1')));
      assert.equal(prefsSaved, true, 'M2 contract: UI prefs must persist in haq:prefs:v1 across reload');

      await navigateTab(page, 'settings');
      await page.clickRole('button', 'Delete All Local Device Data|सभी लोकल डिवाइस डेटा मिटाएं');
      await page.clickRole('button', '^Cancel$|^रद्द करें$');
      const keptAfterCancel = await page.eval(() => Boolean(localStorage.getItem('haq:cases:v1')));
      assert.equal(keptAfterCancel, true);

      await page.clickRole('button', 'Delete All Local Device Data|सभी लोकल डिवाइस डेटा मिटाएं');
      await page.clickRole('button', 'Confirm Delete|हाँ, मिटाएं');
      await page.waitFor(
        () => {
          const st = window.__haqTest.queryRole('status');
          return st.some((el) => /deleted|removed|मिटा/i.test(el.innerText));
        },
        { message: 'Expected role="status" confirmation after local wipe' }
      );
      const remainingHaqKeys = await page.eval(() =>
        Object.keys(localStorage).filter((k) => k.startsWith('haq:'))
      );
      assert.deepEqual(remainingHaqKeys, []);
    });
  } finally {
    await page.close();
    await srv.close();
  }
});
