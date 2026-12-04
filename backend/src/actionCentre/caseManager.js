import crypto from 'node:crypto';
import { z } from 'zod';
import { buildDocumentChecklist } from '../workflows/checklist.js';
import { containsSensitiveCredentialRequest } from '../reasoning/clarificationEngine.js';

export const CASE_STATUSES = [
  'not_started',
  'understanding_the_issue',
  'preparing_documents',
  'ready_for_action',
  'action_taken_by_citizen',
  'awaiting_response',
  'follow_up_required',
  'resolved',
  'closed_by_citizen',
];

const CaseIssueSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  subject: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(1000).optional().default(''),
});

const CaseCreateSchema = z.object({
  title: z.string().trim().min(2).max(180),
  problem_summary: z.string().trim().min(2).max(2000),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  issues: z.array(CaseIssueSchema).max(15).optional().default([]),
  jurisdiction: z
    .object({
      level: z.string().default('central'),
      state: z.string().nullable().default(null),
      district: z.string().nullable().default(null),
      jurisdiction_code: z.string().default('IN-CENTRAL'),
    })
    .optional()
    .default({ level: 'central', state: null, district: null, jurisdiction_code: 'IN-CENTRAL' }),
  status: z.enum(CASE_STATUSES).optional().default('not_started'),
  important_dates: z.array(z.object({ label: z.string().min(1).max(120), date: z.string().min(4).max(30) })).max(20).optional().default([]),
  source_references: z.array(z.string().min(1).max(120)).max(30).optional().default([]),
  user_notes: z.array(z.string().min(1).max(1000)).max(30).optional().default([]),
  client_case_id: z.string().trim().min(1).max(120).optional(),
});

export function hashOwnerToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

export function extractCitizenToken(req) {
  const headerToken = req.get('x-citizen-token');
  if (headerToken && headerToken.trim()) return headerToken.trim();
  const auth = req.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

export function requireCitizenOwner(req, res, next) {
  const token = extractCitizenToken(req);
  if (!token || token.length < 16) {
    return res.status(401).json({
      error: 'Valid citizen session token (x-citizen-token, minimum 16 characters) is required for private case access.',
    });
  }
  req.citizenOwnerKey = hashOwnerToken(token);
  return next();
}

function sanitizeCaseForResponse(record) {
  if (!record) return null;
  const copy = structuredClone(record);
  delete copy.owner_key;
  return copy;
}

export class ActionCentreStore {
  constructor() {
    this.cases = new Map(); // case_id -> record (with internal owner_key)
  }

  createCase(ownerKey, payload) {
    if (!ownerKey) throw new Error('ownerKey is required');
    const parsed = CaseCreateSchema.parse(payload);
    const now = new Date().toISOString();
    const caseId = `CASE-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const normalizedIssues = parsed.issues.map((iss, idx) => ({
      id: iss.id || `ISS-${idx + 1}`,
      subject: iss.subject,
      title: iss.title,
      notes: iss.notes || '',
    }));

    const record = {
      case_id: caseId,
      owner_key: ownerKey,
      title: parsed.title,
      problem_summary: parsed.problem_summary,
      tags: parsed.tags,
      issues: normalizedIssues,
      jurisdiction: parsed.jurisdiction,
      status: parsed.status,
      created_at: now,
      updated_at: now,
      action_plan: [],
      document_checklist: [],
      draft_references: [],
      important_dates: parsed.important_dates,
      source_references: parsed.source_references,
      user_notes: parsed.user_notes,
      reminders: [],
      ...(parsed.client_case_id ? { client_case_id: parsed.client_case_id } : {}),
      retention_policy: 'ephemeral_session_only',
      sensitive_uploads_stored: false,
    };

    this.cases.set(caseId, record);
    return sanitizeCaseForResponse(record);
  }

  listCases(ownerKey) {
    if (!ownerKey) return [];
    const results = [];
    for (const c of this.cases.values()) {
      if (c.owner_key === ownerKey) {
        results.push(sanitizeCaseForResponse(c));
      }
    }
    return results;
  }

  getCase(ownerKey, caseId) {
    const c = this.cases.get(caseId);
    if (!c || c.owner_key !== ownerKey) return null;
    return sanitizeCaseForResponse(c);
  }

  _getMutableCase(ownerKey, caseId) {
    const c = this.cases.get(caseId);
    if (!c || c.owner_key !== ownerKey) return null;
    return c;
  }

  updateCase(ownerKey, caseId, patch = {}) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;

    if (patch.status !== undefined) {
      if (!CASE_STATUSES.includes(patch.status)) {
        throw new Error(`Invalid case status "${patch.status}"`);
      }
      c.status = patch.status;
    }
    if (typeof patch.title === 'string' && patch.title.trim().length >= 2) {
      c.title = patch.title.trim().slice(0, 180);
    }
    if (typeof patch.problem_summary === 'string' && patch.problem_summary.trim().length >= 2) {
      c.problem_summary = patch.problem_summary.trim().slice(0, 2000);
    }
    if (Array.isArray(patch.tags)) {
      c.tags = patch.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20);
    }
    if (Array.isArray(patch.issues)) {
      c.issues = patch.issues.map((iss, idx) => CaseIssueSchema.parse({ ...iss, id: iss.id || `ISS-${idx + 1}` }));
    }
    if (patch.jurisdiction && typeof patch.jurisdiction === 'object') {
      c.jurisdiction = { ...c.jurisdiction, ...patch.jurisdiction };
    }
    if (Array.isArray(patch.user_notes)) {
      c.user_notes = patch.user_notes.map((n) => String(n).slice(0, 1000)).slice(0, 30);
    }
    if (Array.isArray(patch.important_dates)) {
      c.important_dates = patch.important_dates.slice(0, 20);
    }
    if (Array.isArray(patch.source_references)) {
      c.source_references = Array.from(new Set(patch.source_references.map(String))).slice(0, 30);
    }

    c.updated_at = new Date().toISOString();
    return sanitizeCaseForResponse(c);
  }

  deleteCase(ownerKey, caseId) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return false;
    return this.cases.delete(caseId);
  }

  createActionPlanFromGuidance(ownerKey, caseId, guidanceOrPlan = {}) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;

    const now = new Date().toISOString();
    const orderedSteps = Array.isArray(guidanceOrPlan?.decision_plan?.ordered_next_steps)
      ? guidanceOrPlan.decision_plan.ordered_next_steps
      : Array.isArray(guidanceOrPlan?.ordered_next_steps)
        ? guidanceOrPlan.ordered_next_steps
        : [];

    const workflowSteps = Array.isArray(guidanceOrPlan?.workflow_steps) ? guidanceOrPlan.workflow_steps : [];
    const sourceSteps = orderedSteps.length > 0 ? orderedSteps : workflowSteps;

    const steps = sourceSteps.map((s, idx) => ({
      step_id: `STEP-${idx + 1}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      order: Number(s.step || idx + 1),
      title: String(s.title || `Step ${idx + 1}`).slice(0, 200),
      simple_explanation: String(s.what_happens_next || s.if_blocked || s.if_it_does_not_work || s.action || '').slice(0, 600),
      instructions: String(s.action || '').slice(0, 1200),
      relevant_authority: String(s.authority_or_portal || s.where || 'Official Portal / Public Authority').slice(0, 240),
      official_url: /^https?:\/\//i.test(String(s.official_url || '')) ? s.official_url : null,
      required_documents: Array.isArray(s.documents_or_info) ? s.documents_or_info.map(String) : [],
      verified_deadline: null,
      deadline_source_id: null,
      dependencies: idx > 0 ? [`step_${idx}`] : [],
      completed: false,
      evidence_references: Array.isArray(s.supporting_source_ids)
        ? s.supporting_source_ids
        : Array.isArray(s.source_ids)
          ? s.source_ids
          : [],
      externally_submitted: false,
      updated_at: now,
    }));

    c.action_plan = steps;
    c.updated_at = now;
    return {
      case_id: c.case_id,
      action_plan: structuredClone(c.action_plan),
      case_status: c.status,
      externally_submitted: false,
    };
  }

  updateActionStep(ownerKey, caseId, stepId, patch = {}) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;
    const step = c.action_plan.find((s) => s.step_id === stepId);
    if (!step) return { not_found_step: true };

    if (typeof patch.title === 'string' && patch.title.trim()) {
      step.title = patch.title.trim().slice(0, 200);
    }
    if (typeof patch.simple_explanation === 'string') {
      step.simple_explanation = patch.simple_explanation.slice(0, 600);
    }
    if (typeof patch.instructions === 'string' && patch.instructions.trim()) {
      step.instructions = patch.instructions.trim().slice(0, 1200);
    }
    if (typeof patch.relevant_authority === 'string' && patch.relevant_authority.trim()) {
      step.relevant_authority = patch.relevant_authority.trim().slice(0, 240);
    }
    if (Array.isArray(patch.required_documents)) {
      step.required_documents = patch.required_documents.map(String).slice(0, 15);
    }
    if (Array.isArray(patch.dependencies)) {
      step.dependencies = patch.dependencies.map(String).slice(0, 10);
    }
    if (typeof patch.completed === 'boolean') {
      step.completed = patch.completed;
    }
    if (patch.verified_deadline !== undefined && patch.verified_deadline !== null) {
      if (!patch.deadline_source_id || typeof patch.deadline_source_id !== 'string' || !patch.deadline_source_id.trim()) {
        throw new Error('Cannot set an official deadline on an action step without a verified deadline_source_id.');
      }
      step.verified_deadline = String(patch.verified_deadline).trim();
      step.deadline_source_id = patch.deadline_source_id.trim();
    }

    // Never auto-mark case resolved or claim external submission
    step.externally_submitted = false;
    step.updated_at = new Date().toISOString();
    c.updated_at = step.updated_at;

    return {
      case_id: c.case_id,
      step: structuredClone(step),
      case_status: c.status,
    };
  }

  attachChecklistToCase(ownerKey, caseId, { domains = [], subIssues = [], language = 'en', customItems = [] } = {}) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;

    const generated = buildDocumentChecklist({ domains, subIssues, language });
    const items = [];

    for (const g of generated) {
      if (containsSensitiveCredentialRequest(g.label)) continue;
      items.push({
        doc_id: g.id,
        label: g.label,
        description: g.why_needed || '',
        requirement_type: g.requirement_level === 'source_specified' ? 'required' : 'optional',
        validity_or_date_note: null,
        status: 'missing',
        user_note: '',
        linked_case_id: caseId,
        source_ids: Array.isArray(g.source_ids) ? g.source_ids : [],
        upload_supported: false,
        retention_policy: 'metadata_only_no_binary_storage',
      });
    }

    for (let i = 0; i < (customItems || []).length; i += 1) {
      const raw = customItems[i];
      const label = String(raw?.label || '').trim();
      if (!label) continue;
      if (containsSensitiveCredentialRequest(label)) {
        throw new Error('Sensitive credential requests (Aadhaar, PAN, bank account number, password, OTP) are not permitted in checklists.');
      }
      items.push({
        doc_id: raw.doc_id || `DOC-CUSTOM-${Date.now().toString(36)}-${i + 1}`,
        label: label.slice(0, 200),
        description: String(raw.description || '').slice(0, 500),
        requirement_type: raw.requirement_type === 'required' ? 'required' : 'optional',
        validity_or_date_note: raw.validity_or_date_note ? String(raw.validity_or_date_note).slice(0, 120) : null,
        status: ['missing', 'available', 'not_applicable'].includes(raw.status) ? raw.status : 'missing',
        user_note: String(raw.user_note || '').slice(0, 400),
        linked_case_id: caseId,
        source_ids: Array.isArray(raw.source_ids) ? raw.source_ids : [],
        upload_supported: false,
        retention_policy: 'metadata_only_no_binary_storage',
      });
    }

    const byId = new Map(c.document_checklist.map((d) => [d.doc_id, d]));
    for (const item of items) {
      if (!byId.has(item.doc_id)) byId.set(item.doc_id, item);
    }
    c.document_checklist = Array.from(byId.values());
    c.updated_at = new Date().toISOString();
    return structuredClone(c.document_checklist);
  }

  updateDocumentItem(ownerKey, caseId, docId, patch = {}) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;
    const item = c.document_checklist.find((d) => d.doc_id === docId);
    if (!item) return { not_found_doc: true };

    if (patch.status && ['missing', 'available', 'not_applicable'].includes(patch.status)) {
      item.status = patch.status;
    }
    if (typeof patch.user_note === 'string') {
      if (containsSensitiveCredentialRequest(patch.user_note)) {
        throw new Error('Do not record Aadhaar/PAN/bank numbers, passwords, or OTPs inside document notes.');
      }
      item.user_note = patch.user_note.slice(0, 400);
    }
    if (patch.requirement_type && ['required', 'optional'].includes(patch.requirement_type)) {
      item.requirement_type = patch.requirement_type;
    }
    if (patch.validity_or_date_note !== undefined) {
      item.validity_or_date_note = patch.validity_or_date_note ? String(patch.validity_or_date_note).slice(0, 120) : null;
    }
    c.updated_at = new Date().toISOString();
    return structuredClone(item);
  }

  getMissingDocuments(ownerKey, caseId) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;
    const missing = c.document_checklist.filter((d) => d.status === 'missing');
    return {
      case_id: caseId,
      total_checklist_items: c.document_checklist.length,
      missing_count: missing.length,
      required_missing_count: missing.filter((d) => d.requirement_type === 'required').length,
      missing_documents: structuredClone(missing),
    };
  }

  addDraftReference(ownerKey, caseId, ref) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;
    c.draft_references.unshift(ref);
    c.updated_at = new Date().toISOString();
    return ref;
  }

  addReminder(ownerKey, caseId, reminder) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;
    c.reminders.unshift(reminder);
    c.updated_at = new Date().toISOString();
    return structuredClone(reminder);
  }

  deleteReminder(ownerKey, caseId, reminderId) {
    const c = this._getMutableCase(ownerKey, caseId);
    if (!c) return null;
    const before = c.reminders.length;
    c.reminders = c.reminders.filter((r) => r.reminder_id !== reminderId);
    if (c.reminders.length === before) return { not_found_reminder: true };
    c.updated_at = new Date().toISOString();
    return { deleted: true };
  }

  /**
   * Idempotently syncs guest local cases into an authenticated citizen's store.
   * Always mints server case IDs so client IDs cannot collide across owners.
   */
  syncGuestCases(ownerKey, rawCases = [], existingCases = null) {
    if (!ownerKey) throw new Error('ownerKey is required');
    if (!Array.isArray(rawCases)) {
      throw new Error('cases must be an array');
    }
    if (rawCases.length > 25) {
      throw new Error('Maximum 25 guest cases per sync request');
    }

    const current = Array.isArray(existingCases) ? existingCases : this.listCases(ownerKey);
    const byCaseId = new Map(current.map((c) => [c.case_id, c]));
    const byClientId = new Map(
      current
        .filter((c) => c.client_case_id)
        .map((c) => [c.client_case_id, c]),
    );

    const upserted = [];
    const results = [];
    let syncedCount = 0;
    let skippedCount = 0;

    for (const raw of rawCases) {
      if (!raw || typeof raw !== 'object') continue;
      const clientCaseId = String(raw.client_case_id || raw.id || '').trim().slice(0, 120);
      const serverCaseId = String(raw.server_case_id || '').trim().slice(0, 120);

      const matched =
        (serverCaseId && byCaseId.get(serverCaseId)) ||
        (clientCaseId && (byClientId.get(clientCaseId) || byCaseId.get(clientCaseId)));

      if (matched) {
        this.cases.set(matched.case_id, { ...matched, owner_key: ownerKey });
        skippedCount += 1;
        results.push({
          client_case_id: clientCaseId || matched.client_case_id || matched.case_id,
          case_id: matched.case_id,
          status: 'already_synced',
          case: sanitizeCaseForResponse(matched),
        });
        continue;
      }

      const payload = {
        title: raw.title,
        problem_summary: raw.problem_summary || raw.summary || raw.title,
        tags: Array.isArray(raw.tags) ? raw.tags : [],
        issues: Array.isArray(raw.issues) ? raw.issues : [],
        jurisdiction: raw.jurisdiction,
        status: CASE_STATUSES.includes(raw.status) ? raw.status : 'not_started',
        important_dates: Array.isArray(raw.important_dates) ? raw.important_dates : [],
        source_references: Array.isArray(raw.source_references) ? raw.source_references : [],
        user_notes: Array.isArray(raw.user_notes) ? raw.user_notes : [],
        ...(clientCaseId ? { client_case_id: clientCaseId } : {}),
      };

      const created = this.createCase(ownerKey, payload);
      const mutable = this._getMutableCase(ownerKey, created.case_id);
      if (mutable && Array.isArray(raw.document_checklist) && raw.document_checklist.length > 0) {
        mutable.document_checklist = raw.document_checklist.slice(0, 40).map((item, idx) => ({
          doc_id: String(item?.doc_id || item?.id || `DOC-${idx + 1}`).slice(0, 80),
          label: String(item?.label || item?.title || `Document ${idx + 1}`).slice(0, 200),
          description: String(item?.description || '').slice(0, 400),
          requirement_type: item?.requirement_type === 'optional' ? 'optional' : 'required',
          status: ['missing', 'have', 'need_help'].includes(item?.status) ? item.status : 'missing',
          user_note: item?.user_note ? String(item.user_note).slice(0, 400) : '',
          updated_at: mutable.updated_at,
        }));
      }

      const finalRecord = sanitizeCaseForResponse(mutable || created);
      byCaseId.set(finalRecord.case_id, finalRecord);
      if (clientCaseId) byClientId.set(clientCaseId, finalRecord);
      upserted.push(finalRecord);
      syncedCount += 1;
      results.push({
        client_case_id: clientCaseId || finalRecord.case_id,
        case_id: finalRecord.case_id,
        status: 'synced',
        case: finalRecord,
      });
    }

    return {
      synced_count: syncedCount,
      skipped_count: skippedCount,
      upserted,
      results,
      cases: Array.from(byCaseId.values()),
    };
  }
}

let defaultStore = null;

export function getDefaultActionCentreStore() {
  if (!defaultStore) {
    defaultStore = new ActionCentreStore();
  }
  return defaultStore;
}
