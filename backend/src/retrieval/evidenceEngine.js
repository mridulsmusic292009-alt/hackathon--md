import {
  ContradictionItemSchema,
  FreshnessWarningSchema,
  StructuredEvidenceSchema,
  validateCitationBuilder,
  validateEvidenceValidator,
} from './contracts.js';
import { getConflictsForSourceIds } from '../knowledge/registry.js';
import { detectSupersededQueryReferences } from '../knowledge/retriever.js';

const INJECTION_PATTERNS = [
  { regex: /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/gi, label: 'prompt_injection_ignore_instructions' },
  { regex: /disregard\s+(?:all\s+)?(?:previous|prior|above)\s+rules?/gi, label: 'prompt_injection_disregard_rules' },
  { regex: /\bsystem\s*prompt\s*:/gi, label: 'prompt_injection_system_prompt' },
  { regex: /\byou\s+are\s+now\s+(?:an?\s+)?(?:unrestricted|lawyer|admin|root)/gi, label: 'prompt_injection_role_override' },
  { regex: /\boverride\s+(?:haq\s+)?safety\b/gi, label: 'prompt_injection_safety_override' },
  { regex: /<script[\s\S]*?<\/script>/gi, label: 'malicious_script_tag' },
  { regex: /<iframe[\s\S]*?<\/iframe>/gi, label: 'malicious_iframe_tag' },
  { regex: /javascript\s*:/gi, label: 'malicious_javascript_uri' },
];

export function sanitizeRetrievedText(rawText) {
  let clean = String(rawText || '');
  const warnings = [];

  for (const pat of INJECTION_PATTERNS) {
    if (pat.regex.test(clean)) {
      warnings.push(pat.label);
      clean = clean.replace(pat.regex, '[REDACTED_UNTRUSTED_DIRECTIVE]');
    }
  }

  return {
    sanitized_text: clean.trim(),
    injection_detected: warnings.length > 0,
    warnings: Array.from(new Set(warnings)),
  };
}

export function analyzeContradictionsAndFreshness({
  documents = [],
  query = '',
  targetJurisdictionCodes = ['IN-CENTRAL'],
  referenceDateMs = Date.now(),
} = {}) {
  const contradictions = [];
  const freshnessWarnings = [];
  const allowedJ = new Set(targetJurisdictionCodes);

  // 1. Query-level & document-level superseded provision detection
  const { notices: querySuperseded } = detectSupersededQueryReferences(query);
  for (const n of querySuperseded) {
    contradictions.push(
      ContradictionItemSchema.parse({
        type: 'superseded_document',
        severity: 'high',
        document_ids: [n.historical_source_id, n.superseded_by_id].filter(Boolean),
        description: n.explanation_en,
        requires_human_review: false,
      })
    );
  }

  // 2. Registry-recorded conflicts
  const docIds = documents.map((d) => d.id || d.source_id).filter(Boolean);
  for (const c of getConflictsForSourceIds(docIds)) {
    contradictions.push(
      ContradictionItemSchema.parse({
        type: 'conflicting_documents',
        severity: 'high',
        document_ids: [c.source_a_id, c.source_b_id].filter(Boolean),
        description: c.conflict_description || 'Recorded conflict between official sources.',
        requires_human_review: true,
      })
    );
  }

  // 3. Per-document checks: historical/superseded, draft vs final, freshness, pub vs effective date, jurisdiction mismatch
  for (const doc of documents) {
    const id = doc.id || doc.source_id || 'UNKNOWN';
    const activeStatus = doc.active_status || doc.amendment_status || 'active';

    if (activeStatus === 'superseded' || activeStatus === 'repealed' || doc.supersession_status === 'superseded') {
      contradictions.push(
        ContradictionItemSchema.parse({
          type: 'historical_vs_current',
          severity: 'high',
          document_ids: [id],
          description: `Document "${doc.title || doc.document_title || id}" is marked ${activeStatus}; verify active replacement before relying on it.`,
          requires_human_review: true,
        })
      );
    }

    if (doc.document_stage === 'draft_or_proposed' || /\bdraft\s+(notification|rules?|bill)\b/i.test(doc.title || doc.document_title || '')) {
      contradictions.push(
        ContradictionItemSchema.parse({
          type: 'draft_vs_final',
          severity: 'warning',
          document_ids: [id],
          description: `Document "${doc.title || doc.document_title || id}" is a draft or proposed instrument, not enacted final law.`,
          requires_human_review: true,
        })
      );
    }

    const effDate = doc.effective_date ? String(doc.effective_date).slice(0, 10) : null;
    const pubDate = doc.publication_date ? String(doc.publication_date).slice(0, 10) : null;
    if (effDate && pubDate && effDate !== pubDate) {
      contradictions.push(
        ContradictionItemSchema.parse({
          type: 'effective_vs_publication_mismatch',
          severity: 'info',
          document_ids: [id],
          description: `Publication date (${pubDate}) differs from commencement/effective date (${effDate}) on "${doc.title || id}".`,
          requires_human_review: false,
        })
      );
    }

    if (doc.jurisdiction_code && !allowedJ.has(doc.jurisdiction_code)) {
      contradictions.push(
        ContradictionItemSchema.parse({
          type: 'jurisdiction_mismatch',
          severity: 'warning',
          document_ids: [id],
          description: `Document "${doc.title || id}" belongs to ${doc.jurisdiction_code} outside primary target [${Array.from(allowedJ).join(', ')}].`,
          requires_human_review: true,
        })
      );
    }

    const checkedStr = doc.last_checked_at || doc.last_verified_at || doc.retrieved_at || null;
    const checkedMs = checkedStr ? Date.parse(String(checkedStr).slice(0, 10)) : NaN;
    const expiryMs = doc.expiry_date ? Date.parse(String(doc.expiry_date).slice(0, 10)) : NaN;

    if (Number.isFinite(expiryMs) && expiryMs < referenceDateMs) {
      freshnessWarnings.push(
        FreshnessWarningSchema.parse({
          document_id: id,
          status: 'expired',
          last_checked_at: checkedStr,
          effective_date: effDate,
          publication_date: pubDate,
          message: `Document "${doc.title || id}" passed expiry date ${doc.expiry_date}.`,
        })
      );
      contradictions.push(
        ContradictionItemSchema.parse({
          type: 'potentially_outdated',
          severity: 'high',
          document_ids: [id],
          description: `Document "${doc.title || id}" passed expiry date (${doc.expiry_date}).`,
          requires_human_review: true,
        })
      );
    } else if (Number.isFinite(checkedMs) && (referenceDateMs - checkedMs) / (1000 * 60 * 60 * 24) > 180) {
      freshnessWarnings.push(
        FreshnessWarningSchema.parse({
          document_id: id,
          status: 'stale_review',
          last_checked_at: checkedStr,
          effective_date: effDate,
          publication_date: pubDate,
          message: `Document "${doc.title || id}" was last checked over 180 days ago (${String(checkedStr).slice(0, 10)}).`,
        })
      );
      contradictions.push(
        ContradictionItemSchema.parse({
          type: 'potentially_outdated',
          severity: 'warning',
          document_ids: [id],
          description: `Document "${doc.title || id}" has not been re-verified within 180 days.`,
          requires_human_review: true,
        })
      );
    }
  }

  // 4. Pairwise dynamic conflict detection: same subject + jurisdiction with divergent dates/content hashes
  for (let i = 0; i < documents.length; i += 1) {
    for (let j = i + 1; j < documents.length; j += 1) {
      const a = documents[i];
      const b = documents[j];
      const idA = a.id || a.source_id;
      const idB = b.id || b.source_id;
      if (!idA || !idB || idA === idB) continue;

      const sameJuris = a.jurisdiction_code === b.jurisdiction_code;
      const subjA = new Set(a.subjects || [a.domain_tag || a.category_domain].filter(Boolean));
      const subjB = b.subjects || [b.domain_tag || b.category_domain].filter(Boolean);
      const sharedSubject = subjB.some((s) => subjA.has(s));

      const conflictMarkersA = a.conflict_group || a.document_title?.toLowerCase();
      const conflictMarkersB = b.conflict_group || b.document_title?.toLowerCase();
      const explicitPairConflict =
        (sameJuris && sharedSubject && conflictMarkersA && conflictMarkersA === conflictMarkersB && a.content_hash !== b.content_hash) ||
        (sameJuris &&
          sharedSubject &&
          a.effective_date &&
          b.effective_date &&
          a.effective_date !== b.effective_date &&
          String(a.title || a.document_title || '').toLowerCase() === String(b.title || b.document_title || '').toLowerCase());

      if (explicitPairConflict) {
        contradictions.push(
          ContradictionItemSchema.parse({
            type: 'conflicting_documents',
            severity: 'high',
            document_ids: [idA, idB],
            description: `Conflicting versions or effective dates detected between "${a.title || idA}" and "${b.title || idB}" (${a.jurisdiction_code}). Preserve both and escalate for review.`,
            requires_human_review: true,
          })
        );
      }
    }
  }

  return {
    has_contradictions: contradictions.some((c) => c.severity === 'high' || c.type === 'conflicting_documents'),
    contradictions,
    freshness_warnings: freshnessWarnings,
  };
}

export function createCitationBuilder() {
  return validateCitationBuilder({
    id: 'structured_16_field_citation_builder',

    build(passages = []) {
      const evidence = [];
      const sanitizationWarnings = [];

      passages.forEach((p, idx) => {
        const doc = p.document || {};
        const docId = String(doc.id || doc.source_id || `DOC-${idx + 1}`);
        const sourceId = String(doc.source_id || doc.id || docId);
        const sanitizedPassage = sanitizeRetrievedText(p.relevant_passage || '');
        const sanitizedBefore = sanitizeRetrievedText(p.context_before || '');
        const sanitizedAfter = sanitizeRetrievedText(p.context_after || '');

        for (const w of sanitizedPassage.warnings) {
          sanitizationWarnings.push({ document_id: docId, passage_id: p.passage_id, warning: w });
        }

        const item = StructuredEvidenceSchema.parse({
          evidence_id: `EV-${docId}-${idx + 1}`,
          document_id: docId,
          source_id: sourceId,
          document_title: String(doc.title || doc.source_name || doc.document_title || sourceId),
          issuing_authority: String(doc.issuing_authority || 'Official Public Authority'),
          original_url: String(doc.official_url || doc.original_url || 'https://www.india.gov.in/'),
          relevant_passage: sanitizedPassage.sanitized_text || String(doc.title || docId),
          page_number: Number.isInteger(p.page_number) ? p.page_number : null,
          section_or_heading: p.section_or_heading || doc.section_ref || null,
          publication_date: doc.publication_date || null,
          effective_date: doc.effective_date || null,
          retrieval_date: doc.retrieved_at || new Date().toISOString(),
          jurisdiction: String(doc.jurisdiction_code || 'IN-CENTRAL'),
          verification_status: String(doc.verification_status || doc.review_status || 'verified'),
          document_version: String(doc.document_version || doc.source_version || '1.0.0'),
          relevance_info: p.relevance_info || {
            total_score: 0.5,
            keyword_score: 0,
            semantic_score: 0,
            authority_score: 0.5,
            jurisdiction_score: 0.5,
            freshness_score: 0.5,
            matched_terms: [],
          },
          context_before: sanitizedBefore.sanitized_text,
          context_after: sanitizedAfter.sanitized_text,
          content_hash: doc.content_hash,
          sanitized: true,
          provider_id: doc.provider_id || 'hybrid_retriever',
        });
        evidence.push(item);
      });

      return { evidence, sanitization_warnings: sanitizationWarnings };
    },
  });
}

export function createEvidenceValidator() {
  return validateEvidenceValidator({
    id: 'strict_evidence_validator',

    validate({ evidence = [], citedSourceIds = [], citedEvidenceIds = [], minEvidenceCount = 1 } = {}) {
      const seenFingerprints = new Set();
      const deduplicated = [];
      let duplicatesRemoved = 0;

      for (const item of evidence) {
        const normText = item.relevant_passage.toLowerCase().replace(/\s+/g, ' ').slice(0, 240);
        const fp = `${item.document_id}|${item.page_number || ''}|${item.content_hash || normText}`;
        if (seenFingerprints.has(fp)) {
          duplicatesRemoved += 1;
          continue;
        }
        seenFingerprints.add(fp);
        deduplicated.push(item);
      }

      const validDocIds = new Set(deduplicated.flatMap((e) => [e.document_id, e.source_id]));
      const validEvIds = new Set(deduplicated.map((e) => e.evidence_id));
      const invalidCitations = [];

      const validSourceCitations = (citedSourceIds || []).filter((id) => {
        if (validDocIds.has(id)) return true;
        invalidCitations.push({ type: 'source_or_document_id', id });
        return false;
      });

      const validEvidenceCitations = (citedEvidenceIds || []).filter((id) => {
        if (validEvIds.has(id)) return true;
        invalidCitations.push({ type: 'evidence_id', id });
        return false;
      });

      const verifiedCount = deduplicated.filter((e) => e.verification_status === 'verified' || e.verification_status === 'official_source_confirmed').length;
      const sufficientEvidence = deduplicated.length >= minEvidenceCount;

      return {
        valid_evidence: deduplicated,
        duplicates_removed: duplicatesRemoved,
        valid_source_citations: validSourceCitations,
        valid_evidence_citations: validEvidenceCitations,
        invalid_citations: invalidCitations,
        verified_evidence_count: verifiedCount,
        sufficient_evidence: sufficientEvidence,
        insufficient_evidence_reason: sufficientEvidence
          ? null
          : 'No retrieved evidence passages satisfied minimum relevance and verification criteria.',
      };
    },
  });
}
