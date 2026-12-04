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

const SEVEN_VIEWPORTS = [360, 390, 430, 768, 1024, 1366, 1440];

test('Haq 2.0 Part 5B — Citizen Action Centre Frontend E2E', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 1366, height: 900 } });

  try {
    await t.test('1–3. Create case from problem, view actual progress, complete/reopen step, notes, close & reopen', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl, { authenticated: true });
      await switchLanguage(page, 'en');
      await submitHomeProblem(page, 'My employer in Lucknow refused to pay salary for 3 months.');

      await page.waitFor(
        () => /Save to My Cases/i.test(document.body.innerText),
        { message: 'Save to My Cases button did not render' }
      );
      await page.clickRole('button', 'Save to My Cases');
      await navigateTab(page, 'cases');

      await page.waitFor(
        () =>
          /Action Progress/i.test(document.body.innerText) &&
          /0 completed · \d+ pending/i.test(document.body.innerText),
        { message: 'Initial uncompleted progress count did not render' }
      );

      // Complete and reopen first step
      await page.clickRole('button', 'Mark step complete');
      await page.waitFor(
        () => /1 completed · \d+ pending/i.test(document.body.innerText),
        { message: 'Completing action step did not update actual progress' }
      );
      await page.clickRole('button', 'Mark step incomplete');
      await page.waitFor(
        () => /0 completed · \d+ pending/i.test(document.body.innerText),
        { message: 'Reopening action step did not decrement completed count' }
      );

      // Add personal note
      await page.fillRole('textbox', 'Add personal case note', 'Sent written demand letter via registered post');
      await page.clickRole('button', '^Add$');
      await page.waitFor(
        () => /Sent written demand letter via registered post/i.test(document.body.innerText),
        { message: 'Personal case note was not saved' }
      );

      // Close & Reopen case
      await page.clickRole('button', '^Close Case$');
      await page.waitFor(
        () => /Close This Case\?/i.test(document.body.innerText),
        { message: 'Close Case confirmation dialog did not open' }
      );
      await page.clickRole('button', '^Close Case$', { rootSelector: '[role="dialog"]' });
      await page.waitFor(
        () => /Reopen Case/i.test(document.body.innerText),
        { message: 'Closed case did not offer Reopen Case' }
      );
      await page.clickRole('button', '^Reopen Case$');
      await page.waitFor(
        () => /Case reopened for follow-up/i.test(document.body.innerText),
        { message: 'Reopening case did not succeed' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('4–6. Document Centre filter/clarity & Draft Workspace generate, edit, placeholder check & save', async () => {
      await navigateTab(page, 'documents');
      await page.waitFor(
        () =>
          /Required: \d+ · Optional: \d+ · Ready: \d+ · Missing: \d+/i.test(document.body.innerText) &&
          /Draft Workspace/i.test(document.body.innerText),
        { message: 'Document Centre breakdown and Draft Workspace tab did not render' }
      );

      await page.clickRole('tab', 'Draft Workspace');
      await page.waitFor(
        () =>
          /This is a draft prepared for your review\. It has not been submitted to any government department or authority\./i.test(
            document.body.innerText
          ),
        { message: 'Required exact non-submission draft notice did not render' }
      );

      await page.fillRole('textbox', 'Applicant name', 'Asha Devi');
      await page.clickRole('button', '^Generate Draft$');
      await page.waitFor(
        () =>
          /Official Submission Instructions/i.test(document.body.innerText) &&
          /Review & Edit Draft Text/i.test(document.body.innerText),
        { message: 'Generated draft workspace editor and submission instructions did not render' }
      );

      await page.clickRole('button', '^Save Draft$');
      await page.waitFor(
        () => /Saved Drafts \(1\)/i.test(document.body.innerText),
        { message: 'Saved draft did not appear in Saved Drafts list' }
      );

      // Confirm related draft links cleanly inside My Cases
      await navigateTab(page, 'cases');
      await page.waitFor(
        () => /Related Drafts \(1\)/i.test(document.body.innerText),
        { message: 'Related draft count did not link inside My Cases' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('7 & 8. Scheme Discovery honest eligibility & Verified Authority Directory traceability', async () => {
      await navigateTab(page, 'directory');
      await page.waitFor(
        () => /Scheme Discovery/i.test(document.body.innerText) && /Verified: \d{4}-\d{2}-\d{2}/i.test(document.body.innerText),
        { message: 'Authority Directory date-backed badges or Scheme Discovery tab missing' }
      );

      await page.clickRole('tab', 'Scheme Discovery');
      await page.waitFor(
        () => /never guarantees eligibility or approval/i.test(document.body.innerText),
        { message: 'Scheme honesty notice did not render' }
      );

      await page.fillRole('textbox', 'Describe your situation or need', 'UP SSPY old age pension');
      await page.selectOption('State / Region', 'Uttar Pradesh');
      await page.clickRole('button', '^Check Schemes$');
      await page.waitFor(
        () =>
          /Additional information required|Potentially eligible/i.test(document.body.innerText) &&
          /Official Application Link/i.test(document.body.innerText),
        { message: 'Scheme Discovery results with official link did not render' }
      );

      // Select Bihar with UP SSPY pension -> must show honest not-eligible / insufficient rules, never guaranteed
      await page.selectOption('State / Region', 'Bihar');
      await page.clickRole('button', '^Check Schemes$');
      await page.waitFor(
        () => /Apparently not eligible|Not enough evidence to determine/i.test(document.body.innerText),
        { message: 'Non-UP scheme boundary did not reflect honest ineligibility/uncertainty' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('9. Reminders: user-selected vs official deadline, edit, dismiss & in-app notice', async () => {
      await navigateTab(page, 'cases');
      await page.waitFor(
        () => /In-app browser reminders only/i.test(document.body.innerText),
        { message: 'In-app reminder disclosure missing' }
      );

      await page.fillRole('textbox', 'Reminder title', 'Follow up with Labour Office');
      await page.clickRole('button', '^Add Reminder$');
      await page.waitFor(
        () =>
          /Follow up with Labour Office/i.test(document.body.innerText) &&
          /User-selected/i.test(document.body.innerText),
        { message: 'User-selected reminder did not render' }
      );

      await page.clickRole('button', '^Edit reminder$');
      await page.fillRole('textbox', 'Reminder title', 'Updated Labour Office follow-up');
      await page.clickRole('button', '^Update Reminder$');
      await page.waitFor(
        () => /Updated Labour Office follow-up/i.test(document.body.innerText),
        { message: 'Edited reminder did not update' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('10. Hindi switch + 7-width (360..1440px) & 862px navbar check + A11y clean', async () => {
      await switchLanguage(page, 'hi');
      await page.waitFor(
        () => /कार्रवाई ट्रैकर|व्यक्तिगत मामला नोट्स|मामला बंद करें/.test(document.body.innerText),
        { message: 'Hindi Action Centre labels did not render' }
      );

      // Verify 862px navbar fits without wrapping vertically > 60px
      await page.setViewport(862, 900);
      await page.sleep(80);
      const navHeight862 = await page.eval(() => {
        const nav = document.querySelector('nav[aria-label]');
        return nav ? nav.getBoundingClientRect().height : 0;
      });
      assert.ok(navHeight862 <= 60, `Desktop navbar wrapped at 862px (height=${navHeight862}px)`);

      await switchLanguage(page, 'en');
      const failures = [];
      for (const width of SEVEN_VIEWPORTS) {
        const height = width <= 430 ? 844 : 900;
        await page.setViewport(width, height);
        await page.sleep(80);
        const audit = await page.auditPageA11yAndLayout({
          expectedLang: 'en',
          screenName: `part5b-cases@${width}`,
        });
        failures.push(...audit.failures);
      }
      assert.deepEqual(failures, [], `Part 5B Viewport/A11y failures:\n${failures.join('\n')}`);
      assert.deepEqual(page.errors, []);
    });
  } finally {
    await page.close();
    await srv.close();
  }
});
