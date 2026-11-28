import {
  OrchestrationDecisionSchema,
  RetrievalRequestSchema,
  validateKnowledgeProvider,
} from '../knowledge/contracts.js';
import { getRegisteredProviders } from '../knowledge/providers.js';
import { discoverExternalOfficialSources } from '../knowledge/discovery.js';
import { recordRetrievalFailure } from '../knowledge/coverage.js';
import { createRetrievalPlanner } from '../retrieval/planner.js';
import { createHybridRetriever } from '../retrieval/hybridSearch.js';
import { createPassageRetriever } from '../retrieval/passageRetriever.js';
import {
  analyzeContradictionsAndFreshness,
  createCitationBuilder,
  createEvidenceValidator,
} from '../retrieval/evidenceEngine.js';
import { createExternalResearchProvider } from '../retrieval/externalResearch.js';

const defaultPlanner = createRetrievalPlanner();
const defaultHybridRetriever = createHybridRetriever();
const defaultPassageRetriever = createPassageRetriever();
const defaultCitationBuilder = createCitationBuilder();
const defaultEvidenceValidator = createEvidenceValidator();

export function decideInitialAction({ understanding, safetyRisk, sessionContext = [] }) {
  if (safetyRisk?.level === 'immediate') {
    return {
      action: 'refer_human_authority',
      reason: 'Deterministic safety router detected immediate danger.',
      clarifying_question_id: null,
    };
  }

  const hasEnoughHistory = Array.isArray(sessionContext) && sessionContext.length >= 2;
  const issues = understanding?.connected_issues || [];
  if (
    !hasEnoughHistory &&
    understanding?.follow_up_intent === 'new' &&
    issues.length === 1 &&
    issues[0].sub_issue === 'pension_stopped' &&
    understanding?.applicable_jurisdiction?.level === 'unknown'
  ) {
    return {
      action: 'ask_clarifying_question',
      reason: 'State vs Central pension portal depends on pension authority.',
      clarifying_question_id: 'pension_authority_type',
    };
  }

  if (issues.length > 1 || (understanding?.required_knowledge_and_evidence?.subjects || []).length > 1 || issues.length === 0) {
    return {
      action: 'search_multiple_collections',
      reason: 'Query involves multiple connected issues or open-ended subjects across collections.',
      clarifying_question_id: null,
    };
  }

  return {
    action: 'search_existing_rag',
    reason: 'Single well-scoped citizen issue eligible for indexed RAG search.',
    clarifying_question_id: null,
  };
}

export async function executeProviderRetrieval({ request, providers }) {
  const validatedRequest = RetrievalRequestSchema.parse(request);
  const eligible = (providers || [])
    .map(validateKnowledgeProvider)
    .filter((p) => {
      try {
        return p.supports(validatedRequest);
      } catch {
        return false;
      }
    });

  const settled = await Promise.allSettled(
    eligible.map(async (provider) => {
      const start = Date.now();
      try {
        const res = await provider.retrieve(validatedRequest);
        if (!res || typeof res !== 'object') {
          return {
            provider_id: provider.id,
            collection_name: provider.name,
            ok: false,
            error: 'Provider returned empty result',
            sources: [],
            evidence_references: [],
            superseded_notices: [],
            conflict_warnings: [],
            top_score: 0,
            latency_ms: Date.now() - start,
          };
        }
        return res;
      } catch (err) {
        return {
          provider_id: provider.id,
          collection_name: provider.name,
          ok: false,
          error: err?.message || 'Provider execution failed',
          sources: [],
          evidence_references: [],
          superseded_notices: [],
          conflict_warnings: [],
          top_score: 0,
          latency_ms: Date.now() - start,
        };
      }
    })
  );

  return settled.map((entry, idx) => {
    if (entry.status === 'fulfilled') return entry.value;
    const provider = eligible[idx];
    return {
      provider_id: provider?.id || `unknown_${idx}`,
      collection_name: provider?.name || 'Unknown Provider',
      ok: false,
      error: entry.reason?.message || 'Provider rejected',
      sources: [],
      evidence_references: [],
      superseded_notices: [],
      conflict_warnings: [],
      top_score: 0,
      latency_ms: 0,
    };
  });
}

export async function orchestrateKnowledgeRetrieval({
  query,
  understanding,
  safetyRisk = { level: 'normal' },
  sessionContext = [],
  queryEmbedding = null,
  aiProvider = null,
  providers = null,
  limit = 16,
}) {
  const initialDecision = decideInitialAction({ understanding, safetyRisk, sessionContext });

  if (initialDecision.action === 'ask_clarifying_question') {
    const decision = OrchestrationDecisionSchema.parse({
      action: 'ask_clarifying_question',
      reason: initialDecision.reason,
      selected_providers: [],
      clarifying_question_id: initialDecision.clarifying_question_id,
      requires_external_research: false,
      human_authority_referral: false,
      confidence_basis: 'Rule-based disambiguation before portal routing.',
      fallback_used: false,
      retrieval_errors: [],
    });
    return {
      initial_decision: initialDecision,
      decision,
      retrieved_sources: [],
      universal_retrieval: {
        results: [],
        retrieved_passages: [],
        superseded_notices: [],
        conflict_warnings: [],
        top_score: 0,
      },
      discovery_result: null,
      evidence_references: [],
      provider_results: [],
    };
  }

  const activeProviders = providers || getRegisteredProviders();
  const jurisdictionCodes = understanding.applicable_jurisdiction?.jurisdiction_codes || ['IN-CENTRAL'];
  const subjects = understanding.required_knowledge_and_evidence?.subjects || [];

  const providerResults = await executeProviderRetrieval({
    providers: activeProviders,
    request: {
      query,
      understanding,
      jurisdiction_codes: jurisdictionCodes,
      subjects,
      limit,
      include_historical: false,
      include_unverified: false,
      query_embedding: queryEmbedding,
    },
  });

  const retrievalErrors = providerResults
    .filter((r) => !r.ok)
    .map((r) => ({ provider_id: r.provider_id, error: r.error || 'Unknown retrieval error' }));

  const mergedById = new Map();
  const evidenceRefs = [];
  const supersededNotices = [];
  const conflictWarnings = [];
  const universalPassages = [];
  let universalTopScore = 0;

  for (const res of providerResults) {
    if (!res.ok) continue;
    for (const src of res.sources || []) {
      const id = src?.id || src?.source_id;
      if (id && !mergedById.has(id)) {
        mergedById.set(id, src);
      }
      if (res.provider_id === 'universal_hybrid_index' && src?.matched_passage) {
        universalPassages.push({
          source_id: id,
          source_name: src.title,
          official_url: src.official_url,
          authority_level: src.authority_level,
          verification_status: src.verification_status,
          passage_id: src.matched_passage.passage_id,
          section: src.matched_passage.section,
          excerpt_en: src.matched_passage.text_en,
          excerpt_hi: src.matched_passage.text_hi,
          score: src.retrieval_score || 0,
        });
      }
    }
    if (res.provider_id === 'universal_hybrid_index') {
      universalTopScore = Math.max(universalTopScore, res.top_score || 0);
    }
    for (const ref of res.evidence_references || []) evidenceRefs.push(ref);
    for (const sup of res.superseded_notices || []) {
      if (!supersededNotices.some((x) => x.historical_source_id === sup.historical_source_id)) {
        supersededNotices.push(sup);
      }
    }
    for (const conf of res.conflict_warnings || []) conflictWarnings.push(conf);
  }

  const mergedSources = Array.from(mergedById.values());
  const universalResults = providerResults.find((r) => r.provider_id === 'universal_hybrid_index')?.sources || [];
  const legacyMatchedIssues = (understanding.connected_issues || []).filter((i) => Boolean(i.sub_issue));
  const needsCurrentInfo = Boolean(understanding.required_knowledge_and_evidence?.needs_current_information);
  const jurisdictionVerified = Boolean(understanding.applicable_jurisdiction?.verified);

  // Part 3A: Retrieval Planning -> Multi-source Hybrid Search -> Passage Extraction -> Contradiction & Citation Validation
  const retrievalPlan = defaultPlanner.plan({
    query,
    understanding,
    filters: { jurisdiction_codes: jurisdictionCodes },
  });

  const plannedRankMap = new Map();
  for (const sq of retrievalPlan.sub_queries) {
    const subSearch = defaultHybridRetriever.search({
      query: sq.query,
      filters: retrievalPlan.metadata_filters,
      queryEmbedding,
      pageSize: 6,
    });
    for (const item of subSearch.items) {
      const docId = item.document.id || item.document.source_id;
      const prev = plannedRankMap.get(docId);
      if (!prev || item.total_score > prev.total_score) {
        plannedRankMap.set(docId, item);
      }
    }
  }
  const plannedRankedItems = Array.from(plannedRankMap.values()).sort((a, b) => b.total_score - a.total_score);
  const extractedPassages = defaultPassageRetriever.extractPassages({
    query,
    rankedResults: plannedRankedItems,
    maxPassagesPerDoc: 2,
    maxTotalPassages: 10,
  });
  const builtCitations = defaultCitationBuilder.build(extractedPassages);
  const evidenceValidation = defaultEvidenceValidator.validate({
    evidence: builtCitations.evidence,
    citedSourceIds: builtCitations.evidence.map((e) => e.source_id),
    citedEvidenceIds: builtCitations.evidence.map((e) => e.evidence_id),
  });
  const contradictionReport = analyzeContradictionsAndFreshness({
    documents: mergedSources.length > 0 ? mergedSources : plannedRankedItems.map((x) => x.document),
    query,
    targetJurisdictionCodes: jurisdictionCodes,
  });

  const needsExternalDiscovery =
    needsCurrentInfo ||
    !jurisdictionVerified ||
    retrievalPlan.requires_external_research ||
    (legacyMatchedIssues.length === 0 && universalTopScore < 0.45);

  let discoveryResult = null;
  let externalResearchReport = null;
  if (needsExternalDiscovery) {
    const extProvider = createExternalResearchProvider({ aiProvider });
    const [discRes, extRes] = await Promise.all([
      discoverExternalOfficialSources({
        query: understanding.problem_description || query,
        jurisdiction: understanding.applicable_jurisdiction,
        language: understanding.language,
        missingInformation: understanding.missing_information || [],
        aiProvider,
      }),
      extProvider.research({
        query: understanding.problem_description || query,
        jurisdiction: understanding.applicable_jurisdiction,
        language: understanding.language,
      }),
    ]);
    discoveryResult = discRes;
    externalResearchReport = extRes;
    if (legacyMatchedIssues.length === 0 && universalTopScore < 0.45) {
      recordRetrievalFailure({
        jurisdictionCode: understanding.applicable_jurisdiction?.state_code || (jurisdictionVerified ? 'IN-CENTRAL' : 'UNVERIFIED'),
        subjects,
      });
    }
  }

  // Compute final OrchestrationDecision across all 7 canonical actions
  let finalAction = 'answer_with_verified_info';
  let finalReason = 'Grounded evidence retrieved from verified knowledge collections.';
  let humanReferral = safetyRisk?.level !== 'normal' || !jurisdictionVerified;

  if (needsCurrentInfo) {
    finalAction = 'request_external_research';
    finalReason = 'Query requires current/latest rates, circulars, or live rules beyond static verified records.';
  } else if (!jurisdictionVerified) {
    finalAction = 'refer_human_authority';
    finalReason = 'State-specific rules are unverified for this jurisdiction; refer to Central options, DLSA (15100), and official state portal.';
    humanReferral = true;
  } else if (mergedSources.length === 0 || (legacyMatchedIssues.length === 0 && universalTopScore < 0.45)) {
    if (discoveryResult?.discovered_sources?.length > 0) {
      finalAction = 'request_external_research';
      finalReason = 'Indexed collections lacked exact coverage; external official portals surfaced as unverified leads alongside DLSA/grievance routes.';
    } else {
      finalAction = 'return_limitation_notice';
      finalReason = retrievalErrors.length > 0
        ? 'Knowledge provider retrieval failed or returned insufficient verified sources; returning transparent limitation.'
        : 'No verified indexed sources matched this specific scenario; returning transparent limitation and human legal-aid routes.';
    }
    humanReferral = true;
  } else if (safetyRisk?.level === 'immediate') {
    finalAction = 'refer_human_authority';
    finalReason = 'Immediate physical/child safety takes priority over automated retrieval.';
    humanReferral = true;
  }

  const decision = OrchestrationDecisionSchema.parse({
    action: finalAction,
    reason: finalReason,
    selected_providers: providerResults.map((r) => r.provider_id),
    clarifying_question_id: null,
    requires_external_research: needsExternalDiscovery,
    human_authority_referral: humanReferral,
    confidence_basis: `${mergedSources.length} source(s) across ${providerResults.filter((r) => r.ok).length} active provider(s); top universal score ${universalTopScore.toFixed(2)}.`,
    fallback_used: retrievalErrors.length > 0 || universalTopScore < 0.45,
    retrieval_errors: retrievalErrors,
  });

  return {
    initial_decision: initialDecision,
    decision,
    retrieved_sources: mergedSources,
    universal_retrieval: {
      results: universalResults,
      retrieved_passages: universalPassages,
      superseded_notices: supersededNotices,
      conflict_warnings: conflictWarnings,
      top_score: universalTopScore,
    },
    discovery_result: discoveryResult,
    evidence_references: evidenceRefs,
    retrieval_plan: retrievalPlan,
    structured_evidence: evidenceValidation.valid_evidence,
    evidence_validation: evidenceValidation,
    contradiction_report: contradictionReport,
    external_research_report: externalResearchReport,
    sanitization_warnings: builtCitations.sanitization_warnings,
    provider_results: providerResults,
  };
}
