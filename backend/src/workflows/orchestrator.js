import { redactPII } from '../privacy/redactor.js';
import { detectSafetyRisk, buildVerifiedEmergencyResponse } from '../safety/router.js';
import { retrieveSources, getDirectory, getSourceById } from '../rag/store.js';
import { validateAndGroundGuidance } from '../rag/validator.js';
import { getAIProvider } from '../ai/provider.js';
import { analyzeProblem, detectLanguage, resolveJurisdiction } from '../understanding/engine.js';
import { buildLocalFallbackGuidance } from './fallback.js';
import { buildDocumentChecklist } from './checklist.js';
import { computeVerificationSummary } from './verification.js';
import { retrieveUniversalKnowledge } from '../knowledge/retriever.js';
import { discoverExternalOfficialSources } from '../knowledge/discovery.js';
import { recordRetrievalFailure } from '../knowledge/coverage.js';

function collectCandidateSourceIds(candidate) {
  const ids = new Set();
  for (const issue of candidate?.detected_issues || []) {
    for (const id of issue.source_ids || []) ids.add(id);
  }
  for (const opt of candidate?.rights_and_options || []) {
    for (const id of opt.source_ids || []) ids.add(id);
  }
  for (const step of candidate?.workflow_steps || []) {
    for (const id of step.source_ids || []) ids.add(id);
  }
  return Array.from(ids);
}

function mergeVerifiedJurisdictionSources(retrievedSources, candidate, jurisdictionCodes) {
  const allowed = new Set(jurisdictionCodes || ['IN-CENTRAL']);
  const byId = new Map(retrievedSources.map((s) => [s.id, s]));

  for (const id of collectCandidateSourceIds(candidate)) {
    if (byId.has(id)) continue;
    const src = getSourceById(id);
    if (
      src &&
      (src.amendment_status === 'in_force' || src.amendment_status === 'amended') &&
      src.review_status === 'verified' &&
      allowed.has(src.jurisdiction_code)
    ) {
      byId.set(id, src);
    }
  }
  return Array.from(byId.values());
}

function maybeBuildClarification({ analysis, language, sessionContext, piiRedacted }) {
  if (Array.isArray(sessionContext) && sessionContext.length >= 2) {
    return null;
  }
  if (analysis.followUpIntent && analysis.followUpIntent !== 'new') {
    return null;
  }

  const issues = analysis.issues || [];
  if (issues.length === 1 && issues[0].sub_issue === 'pension_stopped' && analysis.jurisdiction.level === 'unknown') {
    const isHindi = language === 'hi' || language === 'hinglish';
    return {
      status: 'needs_clarification',
      mode: getAIProvider().isAvailable() ? 'gemini_live' : 'local_fallback',
      language,
      pii_redacted: piiRedacted,
      problem_summary: isHindi
        ? 'आपकी पेंशन रुकी हुई है। सही सरकारी पोर्टल बताने के लिए बस एक छोटी जानकारी चाहिए।'
        : 'Your pension has stopped. One quick detail will help identify the exact official portal.',
      detected_domain: 'pension',
      urgency: 'normal',
      clarifying_question: {
        id: 'pension_authority_type',
        question: isHindi
          ? 'यह पेंशन उत्तर प्रदेश सरकार की है (जैसे वृद्धावस्था / विधवा / दिव्यांग पेंशन) या केंद्र सरकार / EPFO की?'
          : 'Is this an Uttar Pradesh State pension (Old Age / Widow / Divyang) or a Central Government / EPFO pension?',
        quick_options: isHindi
          ? [
              'उत्तर प्रदेश सरकार की पेंशन (लखनऊ / यूपी)',
              'केंद्र सरकार / EPFO / रेलवे पेंशन',
              'अन्य राज्य (यूपी से बाहर)',
            ]
          : [
              'Uttar Pradesh State Pension (Lucknow / UP)',
              'Central Government / EPFO Pension',
              'Another State (outside UP)',
            ],
      },
    };
  }

  return null;
}

function buildIntakeContextSummary(intakeContext = {}) {
  const parts = [];
  if (intakeContext.started_when) parts.push(`Started: ${intakeContext.started_when}`);
  if (intakeContext.department_or_party) parts.push(`Office/Party: ${intakeContext.department_or_party}`);
  if (intakeContext.already_applied) parts.push(`Already applied: ${intakeContext.already_applied}`);
  if (intakeContext.written_response) parts.push(`Written reply: ${intakeContext.written_response}`);
  return parts.join('; ');
}

export async function processCitizenGuidance({
  message,
  language: preferredLanguage,
  jurisdictionHint = {},
  sessionContext = [],
  actionIntent = 'new',
  responseMode = 'detailed',
  previousPlanSummary = '',
  intakeContext = {},
  bypassEmergencyCard = false,
}) {
  const intakeSummary = buildIntakeContextSummary(intakeContext);
  const augmentedMessage = intakeSummary ? `${message}\n[Context: ${intakeSummary}]` : message;

  const combinedHistoryText = [
    ...(sessionContext || []).map((t) => t.text || ''),
    augmentedMessage || '',
  ].join('\n');

  const language = detectLanguage(message, preferredLanguage);

  // Stage 1: PII redaction before ANY external AI call
  const { redactedText, hadPii, redactedTypes } = redactPII(augmentedMessage);
  const redactedContext = (sessionContext || []).map((turn) => ({
    role: turn.role,
    text: redactPII(turn.text || '').redactedText,
  }));

  // Stage 2: Deterministic Multilingual Safety Router (runs BEFORE AI questionnaire)
  // Immediate check inspects current message; urgent/ongoing check also respects conversation history across follow-ups.
  let safetyRisk = detectSafetyRisk(message);
  const historySafetyRisk = detectSafetyRisk(combinedHistoryText);
  const aiProvider = getAIProvider();

  if (safetyRisk.level !== 'immediate' && aiProvider.isAvailable() && aiProvider.checkCalibratedSafetyRisk) {
    const decision = await aiProvider.checkCalibratedSafetyRisk(redactedText);
    if (decision && decision.immediateProbability >= 0.8) {
      safetyRisk = {
        ...safetyRisk,
        level: 'immediate',
        alertType: safetyRisk.alertType || 'physical_danger',
        triggers: ['gemini-decision-1'],
      };
    } else if (decision && decision.domesticViolenceProbability >= 0.75 && safetyRisk.level === 'normal') {
      safetyRisk = {
        ...safetyRisk,
        level: 'urgent',
        alertType: 'domestic_violence_or_threat',
        isWomenSafetyContext: true,
      };
    }
  }

  const emergencyContacts = getDirectory({
    jurisdictionCodes: ['IN-CENTRAL', 'IN-UP', 'IN-UP-LKO'],
    emergencyOnly: true,
  });

  if (safetyRisk.level === 'immediate' && !bypassEmergencyCard) {
    const emergencyJurisdiction = resolveJurisdiction(combinedHistoryText, jurisdictionHint, ['family_safety']);
    return buildVerifiedEmergencyResponse({
      language,
      jurisdictionState: emergencyJurisdiction.state,
      emergencyContacts,
      alertType: safetyRisk.alertType || 'physical_danger',
    });
  }

  // Merge ongoing urgent safety signals from session history so follow-ups retain emergency strips
  const effectiveSafetyRisk =
    safetyRisk.level === 'normal' && historySafetyRisk.level !== 'normal'
      ? {
          ...historySafetyRisk,
          level: historySafetyRisk.level === 'immediate' ? 'urgent' : historySafetyRisk.level,
        }
      : safetyRisk;

  // Stage 3: Intelligent Multi-Issue Problem Understanding Engine
  const analysis = await analyzeProblem({
    redactedText,
    originalText: augmentedMessage,
    sessionContext: redactedContext,
    actionIntent,
    language,
    jurisdictionHint,
    safetyRisk: effectiveSafetyRisk,
    aiProvider,
  });

  // Stage 4: Single minimal clarification only when route truly depends on missing fact
  const clarification = maybeBuildClarification({
    analysis,
    language,
    sessionContext,
    piiRedacted: hadPii,
  });
  if (clarification) {
    return clarification;
  }

  const { jurisdiction, detectedDomains, legacyPrimaryDomain } = analysis;

  // Stage 5: Hybrid Legal RAG Retrieval + Smart Public-Service Directory Lookup
  let queryEmbedding = null;
  if (aiProvider.isAvailable() && aiProvider.embedText && process.env.DATABASE_URL) {
    try {
      queryEmbedding = await aiProvider.embedText(redactedText, 'RETRIEVAL_QUERY');
    } catch {
      queryEmbedding = null;
    }
  }

  const initialRetrieved = await retrieveSources({
    query: combinedHistoryText,
    domain: legacyPrimaryDomain === 'general' ? null : legacyPrimaryDomain,
    domains: detectedDomains,
    jurisdictionCodes: jurisdiction.jurisdictionCodes,
    limit: 18,
    queryEmbedding,
  });

  // Universal Hybrid RAG retrieval (open-ended corpus + passage citations + historical BNS/BNSS/BSA notices + conflict check)
  const universalRetrieval = retrieveUniversalKnowledge({
    query: combinedHistoryText,
    jurisdictionCodes: jurisdiction.jurisdictionCodes,
    subjects: analysis.queryProfile?.subjects || [],
    limit: 10,
    includeHistorical: false,
    includeUnverified: false,
    queryEmbedding,
  });

  const directoryDomains = new Set(detectedDomains);
  if (effectiveSafetyRisk.isElderlyContext) directoryDomains.add('family_safety');
  if (effectiveSafetyRisk.isFinancialFraudContext) {
    directoryDomains.add('police_criminal');
    directoryDomains.add('consumer_finance');
  }

  const matchedContacts = getDirectory({
    jurisdictionCodes: jurisdiction.jurisdictionCodes,
    domains: Array.from(directoryDomains).filter((d) => d !== 'general_other'),
  });

  const legalAidContacts = getDirectory({
    jurisdictionCodes: jurisdiction.jurisdictionCodes,
    categories: ['legal_aid'],
  });
  const contactMap = new Map();
  for (const c of [...matchedContacts, ...legalAidContacts]) {
    contactMap.set(c.id, c);
  }
  const verifiedContacts = Array.from(contactMap.values());

  // Broad External Discovery when state is unverified OR indexed knowledge has low relevance and no specific legacy playbook matched
  const hasSpecificPlaybook = (analysis.issues || []).length > 0;
  const needsExternalDiscovery =
    !jurisdiction.verified ||
    (!hasSpecificPlaybook && universalRetrieval.top_score < 0.45);

  let discoveryResult = null;
  if (needsExternalDiscovery) {
    discoveryResult = await discoverExternalOfficialSources({
      query: redactedText,
      jurisdiction,
      language,
      missingInformation: analysis.missingInfo || [],
      aiProvider,
    });
    if (!hasSpecificPlaybook && universalRetrieval.top_score < 0.45) {
      recordRetrievalFailure({
        jurisdictionCode: jurisdiction.state_code || (jurisdiction.verified ? 'IN-CENTRAL' : 'UNVERIFIED'),
        subjects: analysis.queryProfile?.subjects || [],
      });
    }
  }

  // Always prepare curated grounded baseline response
  const fallbackCandidate = buildLocalFallbackGuidance({
    domain: legacyPrimaryDomain,
    analysis,
    followUpIntent: analysis.followUpIntent,
    responseMode,
    language,
    jurisdiction,
    piiRedacted: hadPii,
    contacts: verifiedContacts,
    emergencyContacts,
    isUrgentSafety: effectiveSafetyRisk.level !== 'normal' || detectedDomains.includes('family_safety'),
    safetyAlertType: effectiveSafetyRisk.alertType,
    universalRetrieval,
    discoveryResult,
  });

  // Merge legacy retrieved sources + universal retrieved sources + baseline cited sources
  const combinedSourcePool = [];
  const seenPoolIds = new Set();
  for (const src of [...initialRetrieved, ...(universalRetrieval.results || [])]) {
    if (src?.id && !seenPoolIds.has(src.id)) {
      seenPoolIds.add(src.id);
      combinedSourcePool.push(src);
    }
  }

  // Guarantee that every valid jurisdiction-approved source referenced by the baseline plan is in retrievedSources
  const retrievedSources = mergeVerifiedJurisdictionSources(
    combinedSourcePool,
    fallbackCandidate,
    jurisdiction.jurisdictionCodes
  );

  const subIssues = (analysis.issues || []).map((i) => i.sub_issue).filter(Boolean);
  const documentChecklist = buildDocumentChecklist({
    domains: detectedDomains,
    subIssues,
    language,
  });

  const finalizeResponse = (validatedResult) => {
    const out = validatedResult.response;
    out.document_checklist = documentChecklist;
    if (universalRetrieval.retrieved_passages?.length) {
      out.retrieved_passages = universalRetrieval.retrieved_passages.slice(0, 5);
    }
    if (universalRetrieval.superseded_notices?.length) {
      out.superseded_notices = universalRetrieval.superseded_notices;
    }
    if (universalRetrieval.conflict_warnings?.length) {
      out.conflict_warnings = universalRetrieval.conflict_warnings;
    }
    if (discoveryResult?.discovered_sources?.length) {
      out.discovered_sources = discoveryResult.discovered_sources;
    }
    out.retrieval_metadata = {
      pipeline: 'universal_hybrid_v3',
      detected_subjects: analysis.queryProfile?.subjects || [],
      detected_script: analysis.queryProfile?.script_language || language,
      entities: analysis.queryProfile?.entities || [],
      local_governance_tier: analysis.queryProfile?.local_governance_tier || null,
      discovery_status: discoveryResult?.discovery_status || 'not_needed',
    };
    out.verification_summary = computeVerificationSummary({
      status: out.status,
      jurisdiction: out.jurisdiction,
      sources: out.sources,
      humanReferral: out.human_referral,
      missingInfo: analysis.missingInfo,
      supersededNotices: universalRetrieval.superseded_notices || [],
      discoveredSources: discoveryResult?.discovered_sources || [],
      conflictWarnings: universalRetrieval.conflict_warnings || [],
      language: out.language,
    });
    return {
      ...out,
      redacted_pii_types: redactedTypes,
      ...(validatedResult.warnings?.length ? { validation_warnings: validatedResult.warnings } : {}),
    };
  };

  // If state-specific jurisdiction is unverified, never ask LLM to invent state portals
  if (!jurisdiction.verified || retrievedSources.length === 0) {
    const validatedFallback = validateAndGroundGuidance(fallbackCandidate, retrievedSources);
    return finalizeResponse(validatedFallback);
  }

  // Stage 6: Live Gemini Grounded Guidance + Independent Citation/Policy Validation
  if (aiProvider.isAvailable()) {
    try {
      const llmJson = await aiProvider.generateGroundedGuidance({
        redactedInput: redactedText,
        sessionContext: redactedContext,
        analysis,
        actionIntent: analysis.followUpIntent,
        responseMode,
        previousPlanSummary,
        language,
        jurisdiction,
        retrievedSources,
        verifiedContacts,
        historicalNotices: universalRetrieval.superseded_notices || [],
        discoveredSources: discoveryResult?.discovered_sources || [],
      });

      const mergedCandidate = {
        ...fallbackCandidate,
        ...llmJson,
        detected_issues:
          Array.isArray(llmJson.detected_issues) && llmJson.detected_issues.length >= fallbackCandidate.detected_issues.length
            ? llmJson.detected_issues
            : fallbackCandidate.detected_issues,
        status: fallbackCandidate.status,
        mode: 'gemini_live',
        response_mode: responseMode,
        follow_up_mode: analysis.followUpIntent,
        language,
        pii_redacted: hadPii,
        urgency: fallbackCandidate.urgency,
        safety_strip: fallbackCandidate.safety_strip,
        safety_alert: fallbackCandidate.safety_alert,
        jurisdiction,
        contacts: verifiedContacts,
        draft_capability: fallbackCandidate.draft_capability,
      };

      const validatedLive = validateAndGroundGuidance(mergedCandidate, retrievedSources);
      if (validatedLive.ok) {
        return finalizeResponse(validatedLive);
      }
    } catch {
      // Automatic failover to verified local fallback
    }
  }

  const validatedFallback = validateAndGroundGuidance(fallbackCandidate, retrievedSources);
  return finalizeResponse(validatedFallback);
}
