import crypto from 'node:crypto';
import { SUPPORTED_DRAFT_TYPES, generateDocumentDraft } from '../workflows/drafter.js';
import { getSourceById } from '../rag/store.js';

export const DRAFT_TYPE_ALIASES = {
  general_application: 'departmental_representation',
  service_request: 'departmental_representation',
  grievance_letter: 'central_cpgrams_grievance',
  rti_application: 'central_rti_status',
  consumer_complaint: 'consumer_complaint_nch',
  employment_representation: 'labour_unpaid_wages_complaint',
};

export function resolveDraftType(rawType) {
  const clean = String(rawType || '').trim();
  if (SUPPORTED_DRAFT_TYPES.includes(clean)) return clean;
  if (DRAFT_TYPE_ALIASES[clean]) return DRAFT_TYPE_ALIASES[clean];
  return null;
}

export function extractMissingDraftPlaceholders(content) {
  const matches = String(content || '').match(/\[[^\]\n]{3,80}\]/g) || [];
  return Array.from(new Set(matches));
}

export function prepareCitizenDraft({
  draftType,
  language = 'en',
  details = {},
  caseId = null,
  ownerKey = null,
  store = null,
} = {}) {
  const resolvedType = resolveDraftType(draftType);
  if (!resolvedType) {
    throw new Error(`Unsupported draft type "${draftType}"`);
  }

  const draft = generateDocumentDraft({
    draftType: resolvedType,
    language,
    details,
  });

  const resolvedSources = (draft.source_ids || [])
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((s) => ({
      id: s.id,
      title: s.title,
      official_url: s.official_url,
      issuing_authority: s.issuing_authority,
    }));

  const missingPlaceholders = extractMissingDraftPlaceholders(draft.content);
  const isHi = language === 'hi' || language === 'hinglish';

  const result = {
    ...draft,
    requested_draft_type: draftType,
    resolved_draft_type: resolvedType,
    is_draft_only: true,
    submitted_externally: false,
    is_legal_advice: false,
    editable_placeholders: missingPlaceholders,
    missing_details: missingPlaceholders.length > 0 ? draft.fields_to_confirm || missingPlaceholders : [],
    sources: resolvedSources,
    disclaimer: isHi
      ? 'यह केवल एक समीक्षा योग्य ड्राफ्ट है — यह कानूनी सलाह नहीं है और हक़ ने इसे किसी सरकारी पोर्टल या कार्यालय में जमा नहीं किया है।'
      : 'This is an editable DRAFT only — NOT legal advice, and Haq has NOT submitted or filed it with any government authority.',
  };

  if (caseId && ownerKey && store) {
    store.addDraftReference(ownerKey, caseId, {
      draft_ref_id: `DRF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      draft_type: resolvedType,
      title: draft.title,
      is_draft_only: true,
      submitted_externally: false,
      created_at: new Date().toISOString(),
    });
  }

  return result;
}
