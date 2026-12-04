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

test('Google Login Pop-up Gate — All Case & Storage Save Actions Require Google Sign-In', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 1366, height: 900 } });

  try {
    await t.test('1. Unauthenticated user sees scenario modals and /signin route without blocking public features', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');

      // Guidance search works without login
      await submitHomeProblem(page, 'My old age pension has stopped for 6 months in Lucknow');
      await page.waitFor(
        () => /Save to My Cases/i.test(document.body.innerText),
        { message: 'Save to My Cases button did not render' }
      );

      // Clicking "Save to My Cases" opens Add-Case Google Login popup modal
      await page.clickRole('button', 'Save to My Cases');
      await page.waitFor(
        () => {
          const dlg = document.querySelector('[role="dialog"]');
          return (
            dlg &&
            /Sign in to create your case/i.test(dlg.innerText) &&
            /Continue with Google/i.test(dlg.innerText) &&
            /Not Now/i.test(dlg.innerText)
          );
        },
        { message: 'Add-case scenario Google login modal did not appear' }
      );
      const casesBefore = await page.eval(() => localStorage.getItem('haq:cases:v1') || '[]');
      assert.equal(JSON.parse(casesBefore).length, 0, 'Must not save case while logged out');

      // Dismiss modal cleanly with Not Now
      await page.clickRole('button', '^Not Now$', { rootSelector: '[role="dialog"]' });
      await page.waitFor(
        () => !document.querySelector('[role="dialog"]'),
        { message: 'Google login modal did not close on Not Now' }
      );

      // My Cases -> logged-out banner & New Case triggers Add-Case modal
      await navigateTab(page, 'cases');
      await page.waitFor(
        () => /Sign in with Google for Cloud Case Storage/i.test(document.body.innerText),
        { message: 'My Cases logged-out banner did not appear' }
      );
      await page.clickRole('button', 'New Case');
      await page.waitFor(
        () => {
          const dlg = document.querySelector('[role="dialog"]');
          return dlg && /Sign in to create your case/i.test(dlg.innerText);
        },
        { message: 'Google login modal did not open on My Cases -> New Case' }
      );

      // Link from modal opens dedicated /signin page
      await page.clickRole('button', 'Open full sign-in screen', { rootSelector: '[role="dialog"]' });
      await page.waitFor(
        () => /Sign in to Haq/i.test(document.body.innerText) && /Return to Haq without signing in/i.test(document.body.innerText),
        { message: 'Dedicated /signin screen did not render from modal link' }
      );
      await page.clickRole('button', 'Return to Haq without signing in');
      await page.waitFor(
        () => /Tell us your problem/i.test(document.body.innerText),
        { message: 'Return to Haq without signing in did not return cleanly to home' }
      );

      // Documents -> Add Item & Attach & Save Document trigger Save-Document modal
      await navigateTab(page, 'documents');
      await page.fillRole('textbox', 'Document / record name', 'Income Certificate');
      await page.clickRole('button', '^Add Item$');
      await page.waitFor(
        () => {
          const dlg = document.querySelector('[role="dialog"]');
          return dlg && /Sign in to save your document/i.test(dlg.innerText) && /Cancel/i.test(dlg.innerText);
        },
        { message: 'Save-document Google login modal did not open on Documents -> Add Item' }
      );
      await page.clickRole('button', '^Cancel$', { rootSelector: '[role="dialog"]' });

      await page.clickRole('button', 'Attach & Save Document');
      await page.waitFor(
        () => {
          const dlg = document.querySelector('[role="dialog"]');
          return dlg && /Sign in to save your document/i.test(dlg.innerText);
        },
        { message: 'Save-document Google login modal did not open on Attach & Save Document' }
      );
      await page.clickRole('button', '^Cancel$', { rootSelector: '[role="dialog"]' });

      // Draft Workspace -> Generate works publicly; Save Draft triggers Save-Document modal
      await page.clickRole('tab', 'Draft Workspace');
      await page.fillRole('textbox', 'Applicant name', 'Asha Devi');
      await page.clickRole('button', '^Generate Draft$');
      await page.waitFor(
        () => Boolean(window.__haqTest.find('button', '^Save Draft$')),
        { message: 'Save Draft button did not render' }
      );
      await page.clickRole('button', '^Save Draft$');
      await page.waitFor(
        () => {
          const dlg = document.querySelector('[role="dialog"]');
          return dlg && /Sign in to save your document/i.test(dlg.innerText);
        },
        { message: 'Google login modal did not open on Save Draft' }
      );
      const draftsBefore = await page.eval(() => localStorage.getItem('haq:drafts:v1') || '[]');
      assert.equal(JSON.parse(draftsBefore).length, 0, 'Must not save draft while logged out');
      assert.deepEqual(page.errors, []);
    });

    await t.test('2. Post-login opens Create Case form and guest-case migration preserves local data on failure & syncs cleanly', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');

      // Pre-seed a local guest case and pending open_create_case_form transition
      await page.eval(() => {
        localStorage.setItem(
          'haq:cases:v1',
          JSON.stringify([
            {
              id: 'case-guest-seed-1',
              title: 'Local Guest Ration Issue',
              summary: 'Ration card name correction pending locally',
              status: 'new',
              jurisdiction_state: 'IN-UP',
              jurisdiction_district: 'Lucknow',
              jurisdiction_verified: true,
              language: 'en',
              domains: ['welfare'],
              sub_issues: [],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              timeline: [],
              checklist: [],
              reminders: [],
              user_notes: [],
            },
          ])
        );
        sessionStorage.setItem(
          'haq:pending_google_save:v1',
          JSON.stringify({ createdAt: Date.now(), payload: { type: 'open_create_case_form' } })
        );
      });

      await signInTestGoogleCitizen(page, srv.baseUrl);
      await switchLanguage(page, 'en');

      // Pending open_create_case_form opened My Cases -> Create Case form cleanly without auto-creating an empty case
      await page.waitFor(
        () => /Create Case Manually/i.test(document.body.innerText) && /Sync 1 Local Guest Case/i.test(document.body.innerText),
        { message: 'Post-login did not open Create Case form or explicit guest sync consent banner' }
      );
      assert.match(
        await page.eval(() => document.body.innerText),
        /Local Only/,
        'Unsynced guest case must show Local Only badge before explicit user sync'
      );

      // Simulate transient cloud sync failure -> guest case stays intact & Retry Sync appears
      await page.eval(() => {
        const origFetch = window.fetch.bind(window);
        window.__haqOrigFetch = origFetch;
        window.fetch = async (input, init) => {
          const url = typeof input === 'string' ? input : input?.url || '';
          if (url.includes('/action-centre/cases/sync')) {
            return new Response(JSON.stringify({ error: 'Temporary D1 error' }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          return origFetch(input, init);
        };
      });

      await page.clickRole('button', 'Sync Local Cases to Cloud');
      await page.waitFor(
        () => /Guest Case Sync Failed/i.test(document.body.innerText) && /Retry Sync/i.test(document.body.innerText),
        { message: 'Failed guest sync did not show error with Retry Sync' }
      );
      const localAfterFail = await page.eval(() => JSON.parse(localStorage.getItem('haq:cases:v1') || '[]'));
      assert.equal(localAfterFail.length, 1, 'Failed cloud sync must preserve local guest case');

      // Restore fetch and click Retry Sync -> succeeds & marks Synced to Cloud (D1)
      await page.eval(() => {
        if (window.__haqOrigFetch) {
          window.fetch = window.__haqOrigFetch;
          delete window.__haqOrigFetch;
        }
      });
      await page.clickRole('button', 'Retry Sync');
      await page.waitFor(
        () => /Synced to Cloud \(D1\)/i.test(document.body.innerText) && !/Guest Case Sync Failed/i.test(document.body.innerText),
        { message: 'Retry Sync did not transition case to Synced to Cloud (D1)' }
      );
      const localAfterSync = await page.eval(() => JSON.parse(localStorage.getItem('haq:cases:v1') || '[]'));
      assert.equal(localAfterSync.length, 1, 'Guest case sync must not duplicate cases');
      assert.ok(localAfterSync[0].server_case_id, 'Synced case must have server_case_id attached');
      assert.deepEqual(page.errors, []);
    });

    await t.test('3. Signed-in Google citizen can save cases & drafts directly and logout returns to logged-out gate', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl, { authenticated: true });
      await switchLanguage(page, 'en');

      await submitHomeProblem(page, 'My old age pension has stopped for 6 months in Lucknow');
      await page.waitFor(
        () => /Save to My Cases/i.test(document.body.innerText),
        { message: 'Guidance did not render' }
      );
      await page.clickRole('button', 'Save to My Cases');
      await page.waitFor(
        () => /Saved in My Cases/i.test(document.body.innerText) && !document.querySelector('[role="dialog"]'),
        { message: 'Signed-in citizen should save case directly without login prompt' }
      );

      await navigateTab(page, 'cases');
      await page.clickRole('button', 'New Case');
      await page.fillRole('textbox', 'Case title', 'Ration Card Verification');
      await page.fillRole('textbox', 'Brief summary', 'Tracking district food officer verification');
      await page.clickRole('button', 'Save Case');
      await page.waitFor(
        () => /Ration Card Verification/.test(document.body.innerText) && /Synced to Cloud \(D1\)/i.test(document.body.innerText),
        { message: 'Signed-in user could not save new case to cloud' }
      );

      await navigateTab(page, 'documents');
      await page.clickRole('tab', 'Draft Workspace');
      await page.fillRole('textbox', 'Applicant name', 'Asha Devi');
      await page.clickRole('button', '^Generate Draft$');
      await page.waitFor(
        () => Boolean(window.__haqTest.find('button', '^Save Draft$')),
        { message: 'Save Draft button did not render' }
      );
      await page.clickRole('button', '^Save Draft$');
      await page.waitFor(
        () => /Saved Drafts \(1\)/i.test(document.body.innerText),
        { message: 'Signed-in citizen could not save draft cleanly' }
      );

      // Logout clears authenticated state and restores gate
      await page.eval(async () => {
        await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'same-origin' });
      });
      await page.reload();
      await navigateTab(page, 'cases');
      await page.waitFor(
        () => /Sign in with Google for Cloud Case Storage/i.test(document.body.innerText),
        { message: 'Logging out did not return My Cases to logged-out gate' }
      );
      assert.deepEqual(page.errors, []);
    });
  } finally {
    await page.close();
    await srv.close();
  }
});
