import { redactPII } from '../privacy/redactor.js';
import { detectSafetyRisk, buildVerifiedEmergencyResponse } from '../safety/router.js';
import { getDirectory, getSourceById } from '../rag/store.js';
import { validateAndGroundGuidance } from '../rag/validator.js';
import { getAIProvider } from '../ai/provider.js';
import { analyzeProblem, detectLanguage, resolveJurisdiction } from '../understanding/engine.js';
import { buildLocalFallbackGuidance } from './fallback.js';
import { buildDocumentChecklist } from './checklist.js';
import { computeVerificationSummary } from './verification.js';
import { orchestrateKnowledgeRetrieval } from '../orchestration/universalOrchestrator.js';
import { analyzeCitizenSituation } from '../reasoning/situationAnalysis.js';
import { evaluateJurisdictionApplicability } from '../reasoning/jurisdictionEngine.js';
import { reasonOverEvidence } from '../reasoning/evidenceReasoning.js';
import { buildReliableDecision } from '../reasoning/decisionEngine.js';
import { generateTargetedClarifications } from '../reasoning/clarificationEngine.js';
import { assessReliability, enforceSafetyAndRoleGuard } from '../reasoning/reliabilityEngine.js';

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
  aiProviderOverride = null,
  providersOverride = null,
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
  const aiProvider = aiProviderOverride || getAIProvider();

  if (safetyRisk.level !== 'immediate' && aiProvider.isAvailable() && aiProvider.checkCalibratedSafetyRisk) {
    let decision = null;
    try {
      decision = await aiProvider.checkCalibratedSafetyRisk(redactedText);
    } catch {
      decision = null;
    }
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

  // Stage 5: Pluggable Universal Knowledge Orchestration + Public-Service Directory Lookup
  let queryEmbedding = null;
  if (aiProvider.isAvailable() && aiProvider.embedText && process.env.DATABASE_URL) {
    try {
      queryEmbedding = await aiProvider.embedText(redactedText, 'RETRIEVAL_QUERY');
    } catch {
      queryEmbedding = null;
    }
  }

  const orchestration = await orchestrateKnowledgeRetrieval({
    query: combinedHistoryText,
    understanding: analysis.understanding,
    safetyRisk: effectiveSafetyRisk,
    sessionContext,
    queryEmbedding,
    aiProvider,
    providers: providersOverride,
    limit: 18,
  });

  const universalRetrieval = orchestration.universal_retrieval;
  const discoveryResult = orchestration.discovery_result;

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

  if (analysis.understanding?.required_knowledge_and_evidence?.needs_current_information) {
    const isHi = language === 'hi' || language === 'hinglish';
    fallbackCandidate.uncertainty_notes = [
      ...(fallbackCandidate.uncertainty_notes || []),
      isHi
        ? 'आपके प्रश्न में वर्तमान/ताज़ा दर, शुल्क या नवीनतम सरकारी नियम की आवश्यकता है। सटीक वर्तमान आंकड़े आधिकारिक सरकारी पोर्टल पर स्वयं जांचें।'
        : 'Your question requires current or recently updated rates, circulars, or live rules; confirm exact current figures on the official portal.',
    ];
  }

  // Guarantee that every valid jurisdiction-approved source referenced by the baseline plan is in retrievedSources
  const retrievedSources = mergeVerifiedJurisdictionSources(
    orchestration.retrieved_sources,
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
    out.query_understanding = analysis.understanding;
    out.orchestration_decision = orchestration.decision;
    if (orchestration.evidence_references?.length) {
      out.evidence_references = orchestration.evidence_references.slice(0, 8);
    }
    if (orchestration.structured_evidence?.length) {
      out.structured_evidence = orchestration.structured_evidence.slice(0, 8);
    }
    if (orchestration.retrieval_plan) {
      out.retrieval_plan = orchestration.retrieval_plan;
    }
    if (orchestration.contradiction_report) {
      out.contradiction_report = orchestration.contradiction_report;
    }
    if (orchestration.external_research_report) {
      out.external_research_report = orchestration.external_research_report;
    }
    if (orchestration.sanitization_warnings?.length) {
      out.sanitization_warnings = orchestration.sanitization_warnings;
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

    // Part 4A: Reliable Answer & Decision Engine (situation -> jurisdiction -> evidence reasoning -> decision -> clarification -> reliability & safety guard)
    const situationAnalysis = analyzeCitizenSituation({
      message: augmentedMessage,
      understanding: analysis.understanding,
      safetyRisk: effectiveSafetyRisk,
      structuredEvidence: orchestration.structured_evidence || [],
      retrievedSources,
      sessionContext,
    });
    const jurisdictionApplicability = evaluateJurisdictionApplicability({
      situation: situationAnalysis,
      understanding: analysis.understanding,
      structuredEvidence: orchestration.structured_evidence || [],
      retrievedSources,
      message: augmentedMessage,
    });
    const evidenceReasoning = reasonOverEvidence({
      candidate: out,
      structuredEvidence: orchestration.structured_evidence || [],
      retrievedSources,
      jurisdictionEval: jurisdictionApplicability,
      contradictionReport: orchestration.contradiction_report || null,
    });
    const clarificationPlan = generateTargetedClarifications({
      situation: situationAnalysis,
      jurisdictionEval: jurisdictionApplicability,
      evidenceReasoning,
      sessionContext,
      message: augmentedMessage,
      language: out.language,
    });
    const guardedOut = enforceSafetyAndRoleGuard({
      safetyRisk: effectiveSafetyRisk,
      response: out,
      fallbackCandidate,
      emergencyContacts,
      language: out.language,
    });
    const decisionPlan = buildReliableDecision({
      situation: situationAnalysis,
      jurisdictionEval: jurisdictionApplicability,
      evidenceReasoning,
      guidanceCandidate: guardedOut,
      verifiedContacts,
      documentChecklist,
      language: guardedOut.language,
    });
    const reliabilityAssessment = assessReliability({
      situation: situationAnalysis,
      jurisdictionEval: jurisdictionApplicability,
      evidenceReasoning,
      contradictionReport: orchestration.contradiction_report || null,
      clarificationPlan,
      retrievalErrors: orchestration.decision?.retrieval_errors || [],
      language: guardedOut.language,
    });

    guardedOut.situation_analysis = situationAnalysis;
    guardedOut.jurisdiction_applicability = jurisdictionApplicability;
    guardedOut.evidence_reasoning = evidenceReasoning;
    guardedOut.decision_plan = decisionPlan;
    guardedOut.clarification_plan = clarificationPlan;
    guardedOut.reliability_assessment = reliabilityAssessment;

    return {
      ...guardedOut,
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
        structuredEvidence: orchestration.structured_evidence || [],
        contradictionReport: orchestration.contradiction_report || null,
      });

      const hasCoreGeminiPayload =
        llmJson &&
        typeof llmJson.problem_summary === 'string' &&
        llmJson.problem_summary.trim().length > 0 &&
        typeof llmJson.what_this_means === 'string' &&
        llmJson.what_this_means.trim().length > 0 &&
        Array.isArray(llmJson.workflow_steps) &&
        llmJson.workflow_steps.length > 0;

      if (hasCoreGeminiPayload) {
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
      }
    } catch {
      // Automatic failover to verified local fallback
    }
  }

  const validatedFallback = validateAndGroundGuidance(fallbackCandidate, retrievedSources);
  return finalizeResponse(validatedFallback);
}
