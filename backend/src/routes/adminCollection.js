import express from 'express';
import { requireAdminAuth, validateSafeSourceUrl } from '../collection/security.js';
import { CollectionSourceSchema, classifyJurisdictionFromSource } from '../collection/sourceRegistry.js';
import { CollectionStorage, getDefaultCollectionStorage } from '../collection/storage.js';
import { SourceMonitor } from '../collection/pipeline.js';

export function createAdminCollectionRouter({
  storage = getDefaultCollectionStorage(),
  monitor = null,
  allowLocalhostForTests = false,
  requireOfficialDomain = true,
} = {}) {
  const router = express.Router();
  const activeMonitor = monitor || new SourceMonitor({ storage });

  // Protect ALL administrative source-management & ingestion routes
  router.use(requireAdminAuth);

  router.get('/sources', (req, res) => {
    const jurisdictionCode = req.query.jurisdiction_code ? String(req.query.jurisdiction_code) : null;
    const activeOnly = req.query.active_only === 'true';
    const sources = storage.listSources({ activeOnly, jurisdictionCode });
    res.json({ total: sources.length, sources });
  });

  router.post('/sources', async (req, res) => {
    const parsed = CollectionSourceSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid collection source payload',
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    const urlCheck = await validateSafeSourceUrl(parsed.data.official_url, {
      allowLocalhostForTests,
      requireOfficialDomain,
    });
    if (!urlCheck.valid) {
      return res.status(400).json({
        error: `Source URL rejected by security policy (${urlCheck.reason})`,
      });
    }

    const juris = classifyJurisdictionFromSource(parsed.data);
    if (!juris.valid) {
      return res.status(400).json({
        error: `Invalid jurisdiction metadata (${juris.jurisdiction_code})`,
      });
    }

    const saved = await storage.upsertSource({
      ...parsed.data,
      jurisdiction_code: juris.jurisdiction_code,
      government_level: juris.government_level,
      state: juris.state,
      district: juris.district,
    });
    return res.status(201).json({ source: saved });
  });

  router.get('/documents', (req, res) => {
    const sourceId = req.query.source_id ? String(req.query.source_id) : null;
    const jurisdictionCode = req.query.jurisdiction_code ? String(req.query.jurisdiction_code) : null;
    const documents = storage.listDocuments({ sourceId, jurisdictionCode });
    res.json({ total: documents.length, documents });
  });

  router.get('/documents/:documentId/versions', (req, res) => {
    const versions = storage.getDocumentVersions(req.params.documentId);
    res.json({ document_id: req.params.documentId, total: versions.length, versions });
  });

  router.post('/ingest/:sourceId', async (req, res) => {
    const outcome = await activeMonitor.reprocessSource(req.params.sourceId, {
      allowLocalhostForTests,
      requireOfficialDomain,
    });
    return res.status(outcome.ok ? 200 : 422).json(outcome);
  });

  router.post('/monitor/run', async (_req, res) => {
    const summary = await activeMonitor.runScheduledMonitoring({
      allowLocalhostForTests,
      requireOfficialDomain,
    });
    return res.json(summary);
  });

  router.post('/jobs/:jobId/retry', async (req, res) => {
    try {
      const outcome = await activeMonitor.retryFailedJob(req.params.jobId, {
        allowLocalhostForTests,
        requireOfficialDomain,
      });
      return res.status(outcome.ok ? 200 : 422).json(outcome);
    } catch (err) {
      return res.status(404).json({ error: err?.message || 'Job not found' });
    }
  });

  router.get('/jobs', (_req, res) => {
    const jobs = activeMonitor.getJobHistory();
    res.json({ total: jobs.length, jobs });
  });

  router.get('/coverage', (_req, res) => {
    res.json(storage.getCoverageMetadata());
  });

  return router;
}
