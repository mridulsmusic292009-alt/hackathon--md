import { validateExternalResearchProvider } from './contracts.js';
import { config, hasLiveGeminiKey } from '../config.js';
import { redactPII } from '../privacy/redactor.js';
import { validateSafeSourceUrl } from '../collection/security.js';
import { checkRobotsTxtPermission, isApprovedOfficialUrl } from '../knowledge/ingestion.js';
import { sanitizeRetrievedText } from './evidenceEngine.js';

function classifyAuthorityFromUrl(url) {
  const lower = String(url || '').toLowerCase();
  if (lower.includes('indiacode.nic.in') || lower.includes('egazette.gov.in')) {
    return 'primary_official_legal';
  }
  if (lower.includes('myscheme.gov.in') || lower.includes('services.') || lower.includes('rtionline') || lower.includes('pgportal')) {
    return 'official_service_procedural';
  }
  return isApprovedOfficialUrl(url) ? 'official_government_explanatory' : 'unverified_or_unsupported';
}

async function runWithConcurrency(items, maxConcurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;

  const workers = Array.from({ length: Math.max(1, Math.min(maxConcurrency, items.length)) }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

export function createExternalResearchProvider({
  aiProvider = null,
  searchAdapter = null,
  fetchImpl = globalThis.fetch,
  maxConcurrency = 3,
  timeoutMs = 8000,
  maxRetries = 1,
} = {}) {
  const metrics = {
    requests_made: 0,
    rejected_non_official: 0,
    failed_requests: 0,
    estimated_cost_usd: 0,
  };

  return validateExternalResearchProvider({
    id: 'official_external_research_provider',
    metrics,

    async research({ query, jurisdiction = null, language = 'en', allowLocalhostForTests = false } = {}) {
      const retrievedAt = new Date().toISOString();
      const { redactedText } = redactPII(String(query || ''));

      const hasAdapter = typeof searchAdapter === 'function';
      const hasLiveAi =
        hasLiveGeminiKey() &&
        aiProvider &&
        typeof aiProvider.discoverOfficialSourcesWithSearch === 'function';

      if (!hasAdapter && !hasLiveAi) {
        return {
          provider_status: process.env.HAQ_DISABLE_LIVE_AI === 'true' ? 'live_search_disabled' : 'provider_unavailable',
          used_live_search: false,
          discovered_sources: [],
          rejected_sources_count: 0,
          warnings: [
            process.env.HAQ_DISABLE_LIVE_AI === 'true'
              ? 'External live search disabled (HAQ_DISABLE_LIVE_AI=true); did not fabricate external results.'
              : 'No external search provider configured; continuing strictly with indexed knowledge.',
          ],
          metrics: { ...metrics },
          retrieved_at: retrievedAt,
        };
      }

      let rawResults = [];
      let lastError = null;
      const attempts = Math.max(1, maxRetries + 1);

      for (let i = 0; i < attempts; i += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        metrics.requests_made += 1;

        try {
          if (hasAdapter) {
            rawResults = await searchAdapter({
              redactedQuery: redactedText,
              jurisdiction,
              language,
              signal: controller.signal,
            });
          } else {
            rawResults = await aiProvider.discoverOfficialSourcesWithSearch({
              redactedQuery: redactedText,
              jurisdiction,
              language,
            });
            metrics.estimated_cost_usd = Number((metrics.estimated_cost_usd + 0.0005).toFixed(6));
          }
          clearTimeout(timer);
          lastError = null;
          break;
        } catch (err) {
          clearTimeout(timer);
          metrics.failed_requests += 1;
          lastError = err?.message || 'External search provider failed';
        }
      }

      if (lastError) {
        return {
          provider_status: 'provider_error',
          used_live_search: true,
          discovered_sources: [],
          rejected_sources_count: 0,
          warnings: [`External search failed transparently: ${lastError}`],
          metrics: { ...metrics },
          retrieved_at: retrievedAt,
        };
      }

      const validated = [];
      let rejectedCount = 0;

      await runWithConcurrency(rawResults || [], maxConcurrency, async (item) => {
        if (!item?.official_url) {
          rejectedCount += 1;
          return;
        }

        const ssrfCheck = await validateSafeSourceUrl(item.official_url, {
          allowLocalhostForTests,
          requireOfficialDomain: !allowLocalhostForTests,
        });
        if (!ssrfCheck.valid) {
          rejectedCount += 1;
          metrics.rejected_non_official += 1;
          return;
        }

        if (!allowLocalhostForTests && fetchImpl) {
          const robots = await checkRobotsTxtPermission(item.official_url, fetchImpl).catch(() => ({ allowed: true }));
          if (!robots.allowed) {
            rejectedCount += 1;
            return;
          }
        }

        const sanitizedSummary = sanitizeRetrievedText(item.summary || item.snippet || '');
        const sanitizedTitle = sanitizeRetrievedText(item.title || 'Official Government Source');

        validated.push({
          source_id: `EXT-${validated.length + 1}`,
          title: sanitizedTitle.sanitized_text.slice(0, 180),
          official_url: item.official_url,
          issuing_authority: item.issuing_authority || 'Official Public Authority',
          jurisdiction: item.jurisdiction_code || jurisdiction?.state_code || 'IN-CENTRAL',
          publication_date: item.publication_date || null,
          retrieval_date: retrievedAt,
          appears_current: item.appears_current !== false,
          authority_class: item.authority_class || classifyAuthorityFromUrl(item.official_url),
          verification_status: 'discovered_unverified',
          is_newly_discovered: true,
          summary: sanitizedSummary.sanitized_text.slice(0, 400),
          sanitization_warnings: sanitizedSummary.warnings,
        });
      });

      return {
        provider_status: 'live_search_ok',
        used_live_search: true,
        discovered_sources: validated,
        rejected_sources_count: rejectedCount,
        warnings:
          rejectedCount > 0
            ? [`Rejected ${rejectedCount} external candidate(s) due to SSRF, non-official domain, or robots policy.`]
            : [],
        metrics: { ...metrics },
        retrieved_at: retrievedAt,
      };
    },
  });
}
