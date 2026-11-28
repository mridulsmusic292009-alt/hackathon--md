import { retrieveSources } from '../rag/store.js';
import { retrieveUniversalKnowledge } from './retriever.js';
import { discoverExternalOfficialSources } from './discovery.js';
import { RetrievalResultSchema, validateKnowledgeProvider } from './contracts.js';

export const legacyCuratedPackProvider = validateKnowledgeProvider({
  id: 'legacy_curated_packs',
  name: 'Curated Central & UP Legal Packs',
  collectionType: 'topic_pack',

  supports(request) {
    if (Array.isArray(request.collections) && request.collections.length > 0) {
      return request.collections.includes('legacy_curated_packs') || request.collections.includes('topic_pack');
    }
    return true;
  },

  async retrieve(request) {
    const start = Date.now();
    try {
      const domainHints = (request.understanding?.connected_issues || [])
        .map((i) => i.domain_hint)
        .filter(Boolean);
      const sources = await retrieveSources({
        query: request.query,
        domains: domainHints,
        jurisdictionCodes: request.jurisdiction_codes,
        limit: request.limit,
        queryEmbedding: request.query_embedding || null,
      });

      const evidenceRefs = sources.slice(0, 6).map((s) => ({
        source_id: s.id,
        passage_id: `${s.id}#P1`,
        title: s.title,
        section_or_page: s.section_ref || '',
        official_url: s.official_url,
        authority_level: s.authority_level || 'official_portal',
        verification_status: s.review_status || 'verified',
        excerpt: (request.understanding?.language === 'en' ? s.content_en : s.content_hi_plain || s.content_en).slice(0, 320),
        score: domainHints.some((d) => d === s.domain_tag || d === s.category_domain) ? 0.75 : 0.45,
        provider_id: 'legacy_curated_packs',
      }));

      return RetrievalResultSchema.parse({
        provider_id: 'legacy_curated_packs',
        collection_name: 'Curated Central & UP Legal Packs',
        ok: true,
        error: null,
        sources,
        evidence_references: evidenceRefs,
        superseded_notices: [],
        conflict_warnings: [],
        top_score: evidenceRefs[0]?.score || 0,
        latency_ms: Date.now() - start,
      });
    } catch (err) {
      return RetrievalResultSchema.parse({
        provider_id: 'legacy_curated_packs',
        collection_name: 'Curated Central & UP Legal Packs',
        ok: false,
        error: err?.message || 'Legacy pack retrieval error',
        sources: [],
        evidence_references: [],
        latency_ms: Date.now() - start,
      });
    }
  },
});

export const universalCollectionProvider = validateKnowledgeProvider({
  id: 'universal_hybrid_index',
  name: 'Universal Government & Citizen Knowledge Index',
  collectionType: 'indexed_government_documents',

  supports(request) {
    if (Array.isArray(request.collections) && request.collections.length > 0) {
      return (
        request.collections.includes('universal_hybrid_index') ||
        request.collections.includes('indexed_government_documents')
      );
    }
    return true;
  },

  async retrieve(request) {
    const start = Date.now();
    try {
      const res = retrieveUniversalKnowledge({
        query: request.query,
        jurisdictionCodes: request.jurisdiction_codes,
        subjects: request.subjects,
        limit: request.limit,
        includeHistorical: request.include_historical,
        includeUnverified: request.include_unverified,
        queryEmbedding: request.query_embedding || null,
      });

      const evidenceRefs = (res.retrieved_passages || []).map((p) => ({
        source_id: p.source_id,
        passage_id: p.passage_id,
        title: p.source_name,
        section_or_page: p.section || '',
        official_url: p.official_url,
        authority_level: p.authority_level || 'official_portal',
        verification_status: p.verification_status || 'verified',
        excerpt: (request.understanding?.language === 'en' ? p.excerpt_en : p.excerpt_hi || p.excerpt_en || '').slice(0, 320),
        score: p.score || 0,
        provider_id: 'universal_hybrid_index',
      }));

      return RetrievalResultSchema.parse({
        provider_id: 'universal_hybrid_index',
        collection_name: 'Universal Government & Citizen Knowledge Index',
        ok: true,
        error: null,
        sources: res.results || [],
        evidence_references: evidenceRefs,
        superseded_notices: res.superseded_notices || [],
        conflict_warnings: res.conflict_warnings || [],
        top_score: res.top_score || 0,
        latency_ms: Date.now() - start,
      });
    } catch (err) {
      return RetrievalResultSchema.parse({
        provider_id: 'universal_hybrid_index',
        collection_name: 'Universal Government & Citizen Knowledge Index',
        ok: false,
        error: err?.message || 'Universal index retrieval error',
        sources: [],
        evidence_references: [],
        latency_ms: Date.now() - start,
      });
    }
  },
});

export function createExternalResearchHookProvider({ aiProvider = null } = {}) {
  return validateKnowledgeProvider({
    id: 'external_research_hook',
    name: 'External Official Research Provider Interface (Part 1A Hook)',
    collectionType: 'external_research_interface',

    supports(request) {
      const needsCurrent = Boolean(request.understanding?.required_knowledge_and_evidence?.needs_current_information);
      const unverifiedJurisdiction = !request.understanding?.applicable_jurisdiction?.verified;
      const explicitCollection = Array.isArray(request.collections) && request.collections.includes('external_research_hook');
      return needsCurrent || unverifiedJurisdiction || explicitCollection;
    },

    async retrieve(request) {
      const start = Date.now();
      try {
        const disc = await discoverExternalOfficialSources({
          query: request.query,
          jurisdiction: request.understanding?.applicable_jurisdiction,
          language: request.understanding?.language || 'en',
          missingInformation: request.understanding?.missing_information || [],
          aiProvider,
        });
        const evidenceRefs = (disc.discovered_sources || []).map((d) => ({
          source_id: d.source_id,
          passage_id: `${d.source_id}#DISC`,
          title: d.title,
          section_or_page: d.issuing_authority || '',
          official_url: d.official_url,
          authority_level: 'external_discovered',
          verification_status: 'discovered_unverified',
          excerpt: d.summary || '',
          score: 0.25,
          provider_id: 'external_research_hook',
        }));

        return RetrievalResultSchema.parse({
          provider_id: 'external_research_hook',
          collection_name: 'External Official Research Provider Interface (Part 1A Hook)',
          ok: true,
          error: null,
          sources: disc.discovered_sources || [],
          evidence_references: evidenceRefs,
          superseded_notices: [],
          conflict_warnings: [],
          top_score: evidenceRefs.length > 0 ? 0.25 : 0,
          latency_ms: Date.now() - start,
        });
      } catch (err) {
        return RetrievalResultSchema.parse({
          provider_id: 'external_research_hook',
          collection_name: 'External Official Research Provider Interface (Part 1A Hook)',
          ok: false,
          error: err?.message || 'External research hook failed',
          sources: [],
          evidence_references: [],
          latency_ms: Date.now() - start,
        });
      }
    },
  });
}

const providerRegistry = new Map([
  [legacyCuratedPackProvider.id, legacyCuratedPackProvider],
  [universalCollectionProvider.id, universalCollectionProvider],
]);

export function registerKnowledgeProvider(provider) {
  const validated = validateKnowledgeProvider(provider);
  providerRegistry.set(validated.id, validated);
  return validated;
}

export function unregisterKnowledgeProvider(providerId) {
  return providerRegistry.delete(providerId);
}

export function getRegisteredProviders({ includeExternalHook = false, aiProvider = null } = {}) {
  const list = Array.from(providerRegistry.values());
  if (includeExternalHook && !providerRegistry.has('external_research_hook')) {
    list.push(createExternalResearchHookProvider({ aiProvider }));
  }
  return list;
}

export function resetDefaultProviders() {
  providerRegistry.clear();
  providerRegistry.set(legacyCuratedPackProvider.id, legacyCuratedPackProvider);
  providerRegistry.set(universalCollectionProvider.id, universalCollectionProvider);
}
