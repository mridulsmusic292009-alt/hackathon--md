import express from 'express';
import { requireAdminAuth } from '../collection/security.js';
import { getDefaultStateExpansionRegistry } from '../expansion/indiaJurisdictions.js';
import { getDefaultMaintenanceEngine } from '../expansion/knowledgeMaintenance.js';
import { evaluateMultilingualSupport } from '../expansion/multilingualEngine.js';
import { buildLowBandwidthResponse, createSpeechOrchestrator } from '../expansion/voiceAndBandwidth.js';
import { runSystemWideEvaluation } from '../expansion/systemEvaluator.js';

export function createExpansionRouter({
  registry = getDefaultStateExpansionRegistry(),
  maintenance = getDefaultMaintenanceEngine(),
  speech = createSpeechOrchestrator(),
} = {}) {
  const router = express.Router();

  // Public low-bandwidth paginated All-India jurisdictions & coverage
  router.get('/jurisdictions', (req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    const all = registry.listAllJurisdictions();
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.page_size) || 20;
    const compact = req.query.compact === 'true';
    if (req.query.page || req.query.page_size || req.query.compact) {
      return res.json(buildLowBandwidthResponse(all, { page, pageSize, compact, isPrivate: false }));
    }
    return res.json({ total: all.length, cache_policy: 'public_safe_only', jurisdictions: all });
  });

  router.get('/coverage', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    return res.json(registry.getAllIndiaCoverageReport());
  });

  router.get('/languages', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    return res.json(evaluateMultilingualSupport());
  });

  router.get('/voice/capabilities', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    return res.json(speech.getCapabilities());
  });

  router.post('/voice/transcribe', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const out = await speech.transcribe({
      audioBase64: req.body?.audio_base64 || '',
      audioBytes: Number(req.body?.audio_bytes) || 0,
      language: req.body?.language || 'hi',
    });
    return res.json(out);
  });

  router.get('/evaluate', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const report = await runSystemWideEvaluation();
    return res.json(report);
  });

  // Protected State Registration & Auditable Maintenance Routes
  router.post('/states', requireAdminAuth, (req, res) => {
    try {
      const saved = registry.registerStatePackage(req.body || {});
      return res.status(201).json({ state_package: saved });
    } catch (err) {
      return res.status(400).json({ error: err?.message || 'Invalid state expansion package' });
    }
  });

  router.get('/maintenance', requireAdminAuth, (_req, res) => {
    return res.json(maintenance.getMaintenanceDashboard());
  });

  router.post('/maintenance/review/:reviewId', requireAdminAuth, (req, res) => {
    try {
      const audit = maintenance.submitReverification({
        review_id: req.params.reviewId,
        reviewer_id: req.body?.reviewer_id || 'admin',
        decision: req.body?.decision,
        notes: req.body?.notes || '',
      });
      if (!audit) return res.status(404).json({ error: 'Review queue item not found' });
      return res.json({ audit });
    } catch (err) {
      return res.status(400).json({ error: err?.message || 'Invalid re-verification request' });
    }
  });

  return router;
}
