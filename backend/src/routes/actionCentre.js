import express from 'express';
import {
  getDefaultActionCentreStore,
  hashOwnerToken,
} from '../actionCentre/caseManager.js';
import { getGoogleSessionFromReq, requireCitizenIdentity } from './googleAuth.js';
import { prepareCitizenDraft } from '../actionCentre/draftEngine.js';
import { discoverAndAssessSchemes } from '../actionCentre/schemeAssistance.js';
import { discoverVerifiedAuthorities } from '../actionCentre/authorityDiscovery.js';
import { validateAndCreateReminder } from '../actionCentre/reminders.js';

function safeClientError(err, fallback = 'Unable to process request.') {
  if (err?.name === 'ZodError' || (Array.isArray(err?.issues) && err.issues.length > 0)) {
    const first = err.issues?.[0];
    const field = Array.isArray(first?.path) && first.path.length > 0 ? String(first.path[0]) : '';
    return field ? `Please enter a valid value for ${field}.` : fallback;
  }
  const msg = String(err?.message || '').trim();
  if (!msg || /sql|d1|sqlite|syntax|stack|enoent|econn|internal/i.test(msg)) {
    return fallback;
  }
  return msg;
}

export function createActionCentreRouter({ store = getDefaultActionCentreStore() } = {}) {
  const router = express.Router();

  // Public / stateless discovery & draft preparation helpers
  router.post('/schemes/assist', (req, res) => {
    const query = String(req.body?.query || '').trim();
    const jurisdictionCodes = Array.isArray(req.body?.jurisdiction_codes) && req.body.jurisdiction_codes.length > 0
      ? req.body.jurisdiction_codes.map(String)
      : ['IN-CENTRAL', 'IN-UP'];
    const citizenProfile = req.body?.citizen_profile && typeof req.body.citizen_profile === 'object'
      ? req.body.citizen_profile
      : {};
    const language = req.body?.language === 'hi' || req.body?.language === 'hinglish' ? req.body.language : 'en';

    const result = discoverAndAssessSchemes({
      query,
      jurisdictionCodes,
      citizenProfile,
      language,
      limit: Number(req.body?.limit) || 6,
    });
    return res.json(result);
  });

  router.get('/authorities', (req, res) => {
    const result = discoverVerifiedAuthorities({
      query: req.query.q ? String(req.query.q) : '',
      state: req.query.state ? String(req.query.state) : 'uttar_pradesh',
      category: req.query.category ? String(req.query.category) : null,
      domain: req.query.domain ? String(req.query.domain) : null,
      level: req.query.level ? String(req.query.level) : null,
      language: req.query.language === 'hi' || req.query.language === 'hinglish' ? req.query.language : 'en',
    });
    return res.json(result);
  });

  router.post('/drafts/prepare', (req, res) => {
    try {
      const session = getGoogleSessionFromReq(req);
      const ownerKey = session?.sub ? hashOwnerToken(`google:${session.sub}`) : null;
      const caseId = req.body?.case_id ? String(req.body.case_id) : null;
      const draft = prepareCitizenDraft({
        draftType: req.body?.draft_type,
        language: req.body?.language || 'en',
        details: req.body?.details || {},
        caseId,
        ownerKey,
        store: ownerKey && caseId ? store : null,
      });
      return res.json(draft);
    } catch (err) {
      return res.status(400).json({ error: safeClientError(err, 'Unable to prepare draft.') });
    }
  });

  // Private owner-isolated Citizen Case, Action Plan, Document & Reminder routes
  router.use('/cases', requireCitizenIdentity());

  router.get('/cases', (req, res) => {
    const cases = store.listCases(req.citizenOwnerKey);
    return res.json({ total: cases.length, cases });
  });

  router.post('/cases', (req, res) => {
    try {
      const created = store.createCase(req.citizenOwnerKey, req.body || {});
      return res.status(201).json({ case: created });
    } catch (err) {
      return res.status(400).json({ error: safeClientError(err, 'Invalid case details.') });
    }
  });

  router.post('/cases/sync', (req, res) => {
    try {
      const synced = store.syncGuestCases(req.citizenOwnerKey, req.body?.cases);
      return res.json(synced);
    } catch (err) {
      return res.status(400).json({ error: safeClientError(err, 'Invalid guest cases payload.') });
    }
  });

  router.get('/cases/:caseId', (req, res) => {
    const found = store.getCase(req.citizenOwnerKey, req.params.caseId);
    if (!found) return res.status(404).json({ error: 'Case not found' });
    return res.json({ case: found });
  });

  router.patch('/cases/:caseId', (req, res) => {
    try {
      const updated = store.updateCase(req.citizenOwnerKey, req.params.caseId, req.body || {});
      if (!updated) return res.status(404).json({ error: 'Case not found' });
      return res.json({ case: updated });
    } catch (err) {
      return res.status(400).json({ error: safeClientError(err, 'Invalid case update.') });
    }
  });

  router.delete('/cases/:caseId', (req, res) => {
    const deleted = store.deleteCase(req.citizenOwnerKey, req.params.caseId);
    if (!deleted) return res.status(404).json({ error: 'Case not found' });
    return res.json({ deleted: true, case_id: req.params.caseId });
  });

  router.post('/cases/:caseId/action-plan', (req, res) => {
    const plan = store.createActionPlanFromGuidance(req.citizenOwnerKey, req.params.caseId, req.body || {});
    if (!plan) return res.status(404).json({ error: 'Case not found' });
    return res.status(201).json(plan);
  });

  router.patch('/cases/:caseId/action-plan/:stepId', (req, res) => {
    try {
      const outcome = store.updateActionStep(
        req.citizenOwnerKey,
        req.params.caseId,
        req.params.stepId,
        req.body || {}
      );
      if (!outcome) return res.status(404).json({ error: 'Case not found' });
      if (outcome.not_found_step) return res.status(404).json({ error: 'Action step not found' });
      return res.json(outcome);
    } catch (err) {
      return res.status(400).json({ error: err?.message || 'Invalid step update' });
    }
  });

  router.post('/cases/:caseId/documents', (req, res) => {
    try {
      const checklist = store.attachChecklistToCase(req.citizenOwnerKey, req.params.caseId, req.body || {});
      if (!checklist) return res.status(404).json({ error: 'Case not found' });
      return res.status(201).json({ total: checklist.length, document_checklist: checklist });
    } catch (err) {
      return res.status(400).json({ error: err?.message || 'Invalid document checklist payload' });
    }
  });

  router.patch('/cases/:caseId/documents/:docId', (req, res) => {
    try {
      const updated = store.updateDocumentItem(
        req.citizenOwnerKey,
        req.params.caseId,
        req.params.docId,
        req.body || {}
      );
      if (!updated) return res.status(404).json({ error: 'Case not found' });
      if (updated.not_found_doc) return res.status(404).json({ error: 'Document checklist item not found' });
      return res.json({ document: updated });
    } catch (err) {
      return res.status(400).json({ error: err?.message || 'Invalid document update' });
    }
  });

  router.get('/cases/:caseId/documents/missing', (req, res) => {
    const missing = store.getMissingDocuments(req.citizenOwnerKey, req.params.caseId);
    if (!missing) return res.status(404).json({ error: 'Case not found' });
    return res.json(missing);
  });

  router.post('/cases/:caseId/reminders', (req, res) => {
    try {
      const saved = validateAndCreateReminder(
        req.citizenOwnerKey,
        req.params.caseId,
        req.body || {},
        store
      );
      if (!saved) return res.status(404).json({ error: 'Case not found' });
      return res.status(201).json({ reminder: saved });
    } catch (err) {
      return res.status(err?.statusCode || 400).json({ error: safeClientError(err, 'Invalid reminder details.') });
    }
  });

  router.get('/cases/:caseId/reminders', (req, res) => {
    const c = store.getCase(req.citizenOwnerKey, req.params.caseId);
    if (!c) return res.status(404).json({ error: 'Case not found' });
    return res.json({ total: c.reminders.length, reminders: c.reminders });
  });

  router.delete('/cases/:caseId/reminders/:reminderId', (req, res) => {
    const outcome = store.deleteReminder(req.citizenOwnerKey, req.params.caseId, req.params.reminderId);
    if (!outcome) return res.status(404).json({ error: 'Case not found' });
    if (outcome.not_found_reminder) return res.status(404).json({ error: 'Reminder not found' });
    return res.json(outcome);
  });

  return router;
}
