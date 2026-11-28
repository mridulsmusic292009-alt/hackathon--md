import { SUPPORTED_FORMATS } from './extractors.js';
import { getValidJurisdictionCodes } from './sourceRegistry.js';

// All 9 distinct lifecycle statuses required by Section 11
export const DOCUMENT_LIFECYCLE_STATUSES = [
  'discovered',
  'retrieved',
  'processed',
  'indexed_ready',
  'official_source_confirmed',
  'awaiting_review',
  'reviewed',
  'superseded',
  'unavailable',
];

function isValidIsoDate(val) {
  if (val === null || val === undefined || val === '') return true;
  const s = String(val).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const ms = Date.parse(s);
  if (!Number.isFinite(ms)) return false;
  const year = Number(s.slice(0, 4));
  return year >= 1850 && year <= new Date().getUTCFullYear() + 2;
}

export function runDocumentQualityChecks(
  doc,
  { existingDocs = [], validJurisdictionCodes = getValidJurisdictionCodes(), staleDaysThreshold = 180 } = {}
) {
  const issues = [];
  const warnings = [];

  if (!doc || typeof doc !== 'object') {
    return { passed: false, issues: ['invalid_document'], warnings: [], is_duplicate: false, conflicting_doc_id: null };
  }

  if (doc.format && !SUPPORTED_FORMATS.includes(doc.format)) {
    issues.push('unsupported_format');
  }

  if (doc.extraction_status === 'ocr_failed') {
    issues.push('ocr_failed');
  }

  const textLen = String(doc.content_text || '').trim().length;
  if (textLen < 20) {
    issues.push('empty_extraction');
  }

  if (!doc.source_id || !doc.original_url || !doc.document_title || !doc.issuing_authority || !doc.document_type) {
    issues.push('missing_metadata');
  }

  try {
    const parsedUrl = new URL(String(doc.original_url || ''));
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      issues.push('broken_url');
    }
  } catch {
    issues.push('broken_url');
  }

  if (!isValidIsoDate(doc.publication_date)) {
    issues.push('invalid_publication_date');
  }
  if (doc.effective_date && !isValidIsoDate(doc.effective_date)) {
    issues.push('invalid_effective_date');
  }
  if (doc.expiry_date && !isValidIsoDate(doc.expiry_date)) {
    issues.push('invalid_expiry_date');
  }

  const jc = String(doc.jurisdiction_code || '').trim();
  const baseJc = jc.split('-').slice(0, 2).join('-');
  if (!jc || (!validJurisdictionCodes.has(jc) && !validJurisdictionCodes.has(baseJc))) {
    issues.push('incorrect_jurisdiction');
  }

  // Duplicate check: same source_id + same content_hash (or same original_url + same content_hash)
  const duplicateMatch = existingDocs.find(
    (d) =>
      d.document_id !== doc.document_id &&
      d.content_hash === doc.content_hash &&
      (d.source_id === doc.source_id || d.original_url === doc.original_url)
  );
  if (duplicateMatch) {
    warnings.push('duplicate_document');
  }

  // Conflicting version check: same title & jurisdiction from different source/URL with different hash
  const conflictMatch = existingDocs.find(
    (d) =>
      d.document_id !== doc.document_id &&
      d.jurisdiction_code === doc.jurisdiction_code &&
      d.document_title?.toLowerCase() === doc.document_title?.toLowerCase() &&
      d.original_url !== doc.original_url &&
      d.content_hash !== doc.content_hash &&
      d.supersession_status !== 'superseded'
  );
  if (conflictMatch) {
    warnings.push('conflicting_version');
  }

  // Potentially outdated check
  const refDate = doc.publication_date || doc.last_modified_at || doc.retrieved_at;
  if (refDate && isValidIsoDate(String(refDate).slice(0, 10))) {
    const ageDays = (Date.now() - Date.parse(String(refDate).slice(0, 10))) / (1000 * 60 * 60 * 24);
    if (ageDays > staleDaysThreshold * 4) {
      warnings.push('potentially_outdated');
    }
  }
  if (doc.expiry_date && isValidIsoDate(doc.expiry_date) && Date.parse(doc.expiry_date) < Date.now()) {
    warnings.push('potentially_outdated');
  }

  return {
    passed: issues.length === 0,
    issues,
    warnings,
    is_duplicate: Boolean(duplicateMatch),
    duplicate_of_document_id: duplicateMatch?.document_id || null,
    conflicting_doc_id: conflictMatch?.document_id || null,
  };
}
