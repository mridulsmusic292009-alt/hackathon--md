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

test('Haq 2.0 Part 3B — Advanced Research & Evidence Frontend E2E', async (t) => {
  const srv = await startE2EServer();
  const page = await launchBrowserPage({ viewport: { width: 1366, height: 900 } });

  try {
    await t.test('1. Simple question renders source metadata, original link & collapsed Research Details', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(page, 'How do I check the status of my RTI application in Uttar Pradesh?');

      await page.waitFor(
        () => /Official Sources/i.test(document.body.innerText) && /How we found this information/i.test(document.body.innerText),
        { message: 'Official Sources and How we found this information did not render' }
      );

      // Collapsed by default
      const collapsedInitially = await page.eval(() => !/Official sources & documents consulted:/i.test(document.body.innerText));
      assert.equal(collapsedInitially, true, 'Research details must stay collapsed by default');

      // Expand How we found this information
      await page.clickRole('button', 'How we found this information');
      await page.waitFor(
        () => /Official sources & documents consulted:/i.test(document.body.innerText) && /External official search/i.test(document.body.innerText),
        { message: 'Research details panel did not expand cleanly' }
      );
      assert.deepEqual(page.errors, []);
    });

    await t.test('2 & 3. Complex multi-source & multi-issue query links multiple sources with excerpts & original links', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(
        page,
        'Why was my scholarship rejected and how do I claim unpaid salary in Lucknow?'
      );

      await page.waitFor(
        () => /Supported by \d+ official sources/i.test(document.body.innerText) && /Connected Issues Identified/i.test(document.body.innerText),
        { message: 'Multi-source claim strip and Connected Issues did not render' }
      );

      const body = await page.eval(() => document.body.innerText);
      assert.match(body, /Official Sources/i);
      assert.match(body, /Issuing authority:/i);

      const hasHttpLinks = await page.eval(() =>
        Array.from(document.querySelectorAll('a[target="_blank"]')).some((a) =>
          /^https?:\/\//i.test(a.getAttribute('href') || '')
        )
      );
      assert.equal(hasHttpLinks, true, 'Original official URLs must be clickable links');
      assert.deepEqual(page.errors, []);
    });

    await t.test('4 & 5. Hindi and Hinglish questions preserve readable Devanagari & original titles', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'hi');
      await submitHomeProblem(
        page,
        'लखनऊ में मेरी वृद्धावस्था पेंशन 4 महीने से बंद है, मुझे क्या करना चाहिए?'
      );
      await page.waitFor(
        () => /आधिकारिक स्रोत और प्रमाण/i.test(document.body.innerText) && /हमने यह जानकारी कैसे खोज़ी/i.test(document.body.innerText),
        { message: 'Hindi Part 3B source and research sections did not render' }
      );

      await page.clickRole('button', 'Clear|साफ करें');
      await page.waitFor(() => !window.__haqTest.find('button', 'Clear|साफ करें'), {
        message: 'Clear did not reset Home',
      });
      await switchLanguage(page, 'en');
      await submitHomeProblem(
        page,
        'Mera UP scholarship form reject ho gaya aur portal par status pending dikha raha hai'
      );
      await page.waitFor(
        () => /Hinglish understood/i.test(document.body.innerText),
        { message: 'Hinglish scholarship query did not resolve' }
      );
      const body = await page.eval(() => document.body.innerText);
      assert.match(body, /Official Sources/i);
      assert.deepEqual(page.errors, []);
    });

    await t.test('6 & 7. Conflicting sources, outdated laws, external search unavailable & insufficient evidence states', async () => {
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');

      // Outdated / superseded IPC 420 live query
      await submitHomeProblem(page, 'Police refused to register FIR under IPC 420 in Lucknow');
      await page.waitFor(
        () => /Updated Law \/ Portal Transition Notice/i.test(document.body.innerText),
        { message: 'Outdated/superseded IPC 420 notice did not render' }
      );

      // Intercept /api/v1/guide once with structured Part 3A conflicting + external error payload
      await page.clickRole('button', 'Clear|साफ करें');
      await page.enableRequestInterception(async (req) => {
        if (!req.url.includes('/api/v1/guide')) return null;
        return {
          status: 200,
          body: {
            status: 'insufficient_sources',
            mode: 'local_fallback',
            language: 'en',
            pii_redacted: false,
            problem_summary: 'Retrieved circular dates appear inconsistent and external research is unavailable.',
            urgency: 'normal',
            jurisdiction: {
              level: 'state',
              state: 'Uttar Pradesh',
              district: 'Lucknow',
              verified: false,
              note: 'Conflicting circulars require manual official confirmation.',
            },
            what_this_means: 'Two departmental circulars give different appeal timelines.',
            what_to_do_first: 'Verify the latest notification number directly on the official portal.',
            recommended_route: { route_type: 'departmental', label: 'Departmental Confirmation' },
            rights_and_options: [],
            workflow_steps: [],
            contacts: [],
            draft_capability: { available: false, draft_types: [] },
            human_referral: { recommended: true, reason: 'Verify via DLSA 15100.' },
            sources: [
              {
                id: 'SRC-CONFLICT-1',
                title: 'Draft Circular on Fee Reimbursement (2024)',
                section_or_page: 'Clause 4',
                issuing_authority: 'Social Welfare Directorate',
                jurisdiction: 'IN-UP',
                effective_date: '2024-04-01',
                amendment_status: 'amended',
                last_verified_at: '2025-01-10',
                official_url: 'https://scholarship.up.gov.in/',
              },
            ],
            structured_evidence: [
              {
                evidence_id: 'EV-C1',
                document_id: 'DOC-CONFLICT-1',
                source_id: 'SRC-CONFLICT-1',
                document_title: 'Draft Circular on Fee Reimbursement (2024)',
                issuing_authority: 'Social Welfare Directorate',
                original_url: 'https://scholarship.up.gov.in/',
                relevant_passage: 'Appeals must be filed within 15 days of rejection notice.',
                page_number: 2,
                section_or_heading: 'Clause 4',
                publication_date: '2024-03-20',
                effective_date: '2024-04-01',
                retrieval_date: '2026-11-28',
                jurisdiction: 'IN-UP',
                verification_status: 'awaiting_review',
                document_version: '2',
                relevance_info: {
                  total_score: 0.85,
                  keyword_score: 0.8,
                  semantic_score: 0.9,
                  authority_score: 0.9,
                  jurisdiction_score: 1,
                  freshness_score: 0.6,
                  matched_terms: ['scholarship', 'appeal'],
                },
                context_before: 'Students rejected on bank mismatch grounds',
                context_after: 'through the district welfare login.',
              },
            ],
            contradiction_report: {
              has_contradictions: true,
              has_outdated_documents: true,
              contradictions: [
                {
                  type: 'conflicting_documents',
                  severity: 'high',
                  document_ids: ['SRC-CONFLICT-1', 'DOC-CONFLICT-2'],
                  description: '2024 circular states 15-day appeal window whereas 2025 portal notice states 30 days.',
                  requires_human_review: true,
                },
              ],
              freshness_warnings: [
                {
                  document_id: 'DOC-CONFLICT-1',
                  status: 'potentially_outdated',
                  last_checked_at: '2025-01-10',
                  effective_date: '2024-04-01',
                  publication_date: '2024-03-20',
                  message: 'Circular last verified over 180 days ago.',
                },
              ],
            },
            external_research_report: {
              provider_status: 'provider_error',
              used_live_search: true,
              discovered_sources: [],
              rejected_sources_count: 0,
              warnings: ['External research provider failed.'],
            },
            limitations: ['Do not rely solely on conflicted records without checking official portal.'],
          },
        };
      });

      try {
        await submitHomeProblem(page, 'Check conflicting circular and external research failure');
        await page.waitFor(
          () =>
            /Sources Appear Inconsistent/i.test(document.body.innerText) &&
            /External Live Research Unavailable/i.test(document.body.innerText) &&
            /Limited Verified Local Sources/i.test(document.body.innerText) &&
            /Page 2/i.test(document.body.innerText) &&
            /Sources disagree/i.test(document.body.innerText),
          { message: 'Conflicting sources / external failure / Page 2 evidence failed to render' }
        );
      } finally {
        await page.disableRequestInterception();
      }
      assert.deepEqual(page.errors, []);
    });

    await t.test('8. Sources Inspect Details modal & My Cases / Documents preservation', async () => {
      await navigateTab(page, 'sources');
      await page.waitFor(
        () => /41 curated source/i.test(document.body.innerText),
        { message: 'Sources view default count (41) changed' }
      );
      await page.clickRole('button', '^Inspect Details$');
      await page.waitFor(
        () =>
          /Indexed Supporting Passages/i.test(document.body.innerText) &&
          /Open Original Source/i.test(document.body.innerText),
        { message: 'Sources Inspect Details modal and passage search failed' }
      );
      await page.clickRole('button', '^Close$');

      await navigateTab(page, 'cases');
      await page.waitFor(() => /My Cases/i.test(document.body.innerText), {
        message: 'My Cases tab failed to load',
      });
      await navigateTab(page, 'documents');
      await page.waitFor(() => /Document Checklist|Documents/i.test(document.body.innerText), {
        message: 'Documents checklist tab failed to load',
      });
      assert.deepEqual(page.errors, []);
    });

    await t.test('9. Mobile & Desktop Sweep (360px..1440px) zero overflow & A11y clean', async () => {
      await navigateTab(page, 'home');
      await resetHomeAndClearStorage(page, srv.baseUrl);
      await switchLanguage(page, 'en');
      await submitHomeProblem(
        page,
        'My landlord refused to return my deposit and my employer withheld salary in Lucknow'
      );
      await page.waitFor(
        () => /Official Sources/i.test(document.body.innerText) && /How we found this information/i.test(document.body.innerText),
        { message: 'Guidance view did not render before viewport sweep' }
      );

      const failures = [];
      for (const width of SEVEN_VIEWPORTS) {
        const height = width <= 430 ? 844 : 900;
        await page.setViewport(width, height);
        await page.sleep(100);
        const audit = await page.auditPageA11yAndLayout({
          expectedLang: 'en',
          screenName: `part3b-en@${width}`,
        });
        failures.push(...audit.failures);
      }
      assert.deepEqual(failures, [], `Part 3B Viewport/A11y failures:\n${failures.join('\n')}`);
      assert.deepEqual(page.errors, []);
    });
  } finally {
    await page.close();
    await srv.close();
  }
});
