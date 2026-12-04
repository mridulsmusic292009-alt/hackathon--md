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

test('Haq 2.0 Part 4B — Reliable Answer & Decision Experience Frontend E2E', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 1366, height: 900 } });

  try {
    await t.test('1. Simple question renders qualitative reliability badge (zero %) and authority tiers', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(page, 'How do I check the status of my Central RTI appeal online?');

      await page.waitFor(
        () =>
          /Supported by official information|Partially verified/i.test(document.body.innerText) &&
          /Official Sources/i.test(document.body.innerText),
        { message: 'Part 4B reliability badge and Official Sources did not render' }
      );

      const body = await page.eval(() => document.body.innerText);
      assert.ok(!/\d{1,3}%\s*(verified|confidence|match|score)/i.test(body), 'Must never show percentage confidence scores');
      assert.match(body, /Official legislation|Official guidance|Government notification/i);
      assert.doesNotMatch(body, /(?:^|\n)Verified(?:\n|$)/m, 'Contact/source badges must not show bare Verified without metadata');
      assert.deepEqual(page.errors, []);
    });

    await t.test('2. Multi-issue problem shows connected relationship notes, What You May Need & action controls', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(
        page,
        'My employer in Lucknow refused to pay salary for 3 months and threatened to fire me.'
      );

      await page.waitFor(
        () =>
          /Connected Issues Identified/i.test(document.body.innerText) &&
          /What You May Need/i.test(document.body.innerText) &&
          /Mark done/i.test(document.body.innerText),
        { message: 'Multi-issue, What You May Need, or Mark done button did not render' }
      );

      const body = await page.eval(() => document.body.innerText);
      assert.match(body, /Connected issue 1 of/i);
      assert.match(body, /Haq does not submit applications or contact authorities on your behalf/i);
      assert.match(body, /Official link/i);
      assert.deepEqual(page.errors, []);
    });

    await t.test('3. Action step manual toggle persists only user-checked steps into My Cases timeline', async () => {
      // Steps must start unchecked
      const doneBefore = await page.eval(() =>
        Array.from(document.querySelectorAll('button')).filter((b) => /Done \(by me\)/i.test(b.innerText)).length
      );
      assert.equal(doneBefore, 0, 'Actions must never be auto-marked complete');

      await page.clickRole('button', '^Mark done$');
      await page.waitFor(
        () => /Done \(by me\)/i.test(document.body.innerText),
        { message: 'Clicking Mark done did not toggle step completion' }
      );

      await signInTestGoogleCitizen(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(page, 'My employer in Lucknow has not paid my salary for 3 months and bank blocked my account.');
      await page.waitFor(() => Boolean(window.__haqTest.find('button', '^Mark done$')), {
        message: 'Guidance did not reload after Google sign-in',
      });
      await page.clickRole('button', '^Mark done$');
      await page.clickRole('button', 'Save to My Cases|मेरे मामलों में सहेजें');
      await page.waitFor(
        () => /Saved in My Cases/i.test(document.body.innerText),
        { message: 'Could not save case after marking step done' }
      );

      await navigateTab(page, 'cases');
      await page.waitFor(
        () =>
          /Action Tracker & Case Timeline/i.test(document.body.innerText) &&
          document.querySelectorAll('[aria-label="Mark step incomplete"]').length === 1 &&
          document.querySelectorAll('[aria-label="Mark step complete"]').length >= 1,
        { message: 'My Cases did not reflect 1 user-completed step cleanly' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('4. Hindi and Hinglish queries render localized Part 4B answer & reliability UI cleanly', async () => {
      await navigateTab(page, 'home');
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'hi');
      await submitHomeProblem(page, 'लखनऊ में मेरी वृद्धावस्था पेंशन 5 महीने से नहीं आई है।');

      await page.waitFor(
        () =>
          /आधिकारिक जानकारी द्वारा समर्थित|आंशिक रूप से सत्यापित/i.test(document.body.innerText) &&
          /क्या आवश्यक हो सकता है/i.test(document.body.innerText) &&
          /पूर्ण चिह्नित करें/i.test(document.body.innerText),
        { message: 'Hindi Part 4B labels did not render' }
      );

      const hiBody = await page.eval(() => document.body.innerText);
      assert.ok(!/What You May Need|Recommended Next Steps|What This May Mean/.test(hiBody));

      await page.clickRole('button', 'Clear|साफ करें');
      await switchLanguage(page, 'en');
      await submitHomeProblem(page, 'Mera employer Lucknow mein 2 mahine ki salary nahi de raha hai');

      await page.waitFor(
        () =>
          /Hinglish understood/i.test(document.body.innerText) &&
          /Supported by official information|Partially verified/i.test(document.body.innerText),
        { message: 'Hinglish query did not render Part 4B reliability status' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('5. Clarification flow explains why it matters and supports Skip — show general guidance', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.selectOption('Your State / Area|आपका राज्य', 'auto');
      await submitHomeProblem(page, 'My pension has stopped and I did not receive it for 4 months');

      await page.waitFor(
        () =>
          /Why this matters:/i.test(document.body.innerText) &&
          /Skip — show general guidance/i.test(document.body.innerText),
        { message: 'Clarification why-it-matters and Skip button did not render' }
      );

      await page.clickRole('button', 'Skip — show general guidance');
      await page.waitFor(
        () => /Recommended Next Steps|Important Limitation/i.test(document.body.innerText),
        { message: 'Skipping clarification did not proceed to general guidance' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('6. Partial-info clarification_plan panel displays why_needed and Skip for now dismisses cleanly', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');

      await page.enableRequestInterception(async (req) => {
        if (!req.url.includes('/api/v1/guide')) return null;
        return {
          status: 200,
          body: {
            status: 'insufficient_sources',
            mode: 'local_fallback',
            language: 'en',
            pii_redacted: false,
            problem_summary: 'Public welfare scheme eligibility inquiry without confirmed state.',
            urgency: 'normal',
            jurisdiction: { level: 'unknown', state: null, district: null, verified: false },
            what_this_means: 'Scheme rules vary by state and applicant category.',
            what_to_do_first: 'Confirm your state and scheme category on the state portal.',
            recommended_route: { route_type: 'general', label: 'General Welfare Guidance' },
            rights_and_options: [],
            workflow_steps: [],
            contacts: [],
            draft_capability: { available: false, draft_types: [] },
            human_referral: { recommended: true, reason: 'Contact DLSA (15100).' },
            sources: [],
            clarification_plan: {
              needs_clarification: true,
              can_proceed_with_partial_info: true,
              questions: [
                {
                  id: 'clarify_state_or_ut',
                  question: 'Which Indian State or Union Territory does this scheme belong to?',
                  why_needed: 'Eligibility criteria and portals differ across states.',
                  material_impact: 'jurisdiction_applicability',
                  quick_options: ['Uttar Pradesh (Lucknow)', 'Another State'],
                  requests_sensitive_credentials: false,
                },
              ],
            },
            reliability_assessment: {
              outcome: 'no_sufficiently_reliable_source_found',
              label: 'No sufficiently reliable source found',
              explanation: 'No direct verified source matched.',
              factors: { source_authority: 'missing' },
              contains_percentage_scores: false,
            },
            limitations: ['Haq is a citizen information platform — not a lawyer or court.'],
          },
        };
      });

      try {
        await submitHomeProblem(page, 'Can I qualify for state welfare pension scheme subsidy?');
        await page.waitFor(
          () =>
            /Quick Clarification to Sharpen Guidance|What Information Is Missing/i.test(document.body.innerText) &&
            /Eligibility criteria and portals differ across states/i.test(document.body.innerText) &&
            /No Verified Official Source Matched Directly/i.test(document.body.innerText),
          { message: 'clarification_plan and no-reliable-source state did not render' }
        );
        await page.clickRole('button', '^Skip for now$');
        await page.waitFor(
          () => !/Eligibility criteria and portals differ across states/i.test(document.body.innerText),
          { message: 'Skip for now did not dismiss clarification_plan panel' }
        );
      } finally {
        await page.disableRequestInterception();
      }
      assert.deepEqual(page.errors, []);
    });

    await t.test('7. Unverified Bihar & 7-width (360..1440px) responsiveness + strict heading order pass', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await page.selectOption('Your State / Area|आपका राज्य', 'Bihar');
      await submitHomeProblem(page, 'My ration card in Patna, Bihar has been pending for months');

      await page.waitFor(
        () => /State Rules Unverified/i.test(document.body.innerText) && /Official Sources/i.test(document.body.innerText),
        { message: 'Bihar unverified state guidance did not render' }
      );

      const biharBody = await page.eval(() => document.body.innerText);
      assert.ok(!/fcs\.up\.gov\.in|UP Jan Sunwai/i.test(biharBody), 'Must not leak UP portals on Bihar');

      const failures = [];
      for (const width of SEVEN_VIEWPORTS) {
        const height = width <= 430 ? 844 : 900;
        await page.setViewport(width, height);
        await page.sleep(80);
        const audit = await page.auditPageA11yAndLayout({
          expectedLang: 'en',
          screenName: `part4b-en@${width}`,
        });
        failures.push(...audit.failures);
      }
      assert.deepEqual(failures, [], `Part 4B Viewport/A11y failures:\n${failures.join('\n')}`);
      assert.deepEqual(page.errors, []);
    });
  } finally {
    await page.close();
    await srv.close();
  }
});
