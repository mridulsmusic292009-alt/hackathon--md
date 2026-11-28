import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../config.js';
import { buildKnowledgeSourceContract } from '../knowledge/contracts.js';
import { CollectionSourceSchema, buildSeedCollectionSources } from './sourceRegistry.js';

// All 19 Section 6 Document Metadata fields
export const CollectionDocumentSchema = z.object({
  document_id: z.string().min(1),
  source_id: z.string().min(1),
  original_url: z.string().url(),
  document_title: z.string().min(1),
  issuing_authority: z.string().min(1),
  document_type: z.string().min(1),
  publication_date: z.string().nullable().default(null),
  effective_date: z.string().nullable().default(null),
  expiry_date: z.string().nullable().default(null),
  retrieved_at: z.string().min(1),
  last_modified_at: z.string().nullable().default(null),
  document_version: z.number().int().positive(),
  content_hash: z.string().min(1),
  language: z.string().min(1),
  jurisdiction_code: z.string().min(1),
  subject_tags: z.array(z.string()).default([]),
  extraction_status: z.string().min(1),
  supersession_status: z.enum(['current', 'possible_amendment', 'superseded']).default('current'),
  verification_status: z.enum(['awaiting_review', 'reviewed', 'official_source_confirmed']).default('awaiting_review'),
  lifecycle_status: z.string().default('awaiting_review'),
  reliability_class: z.string().default('official_government_explanatory'),
  document_stage: z.string().default('operational_guideline'),
  content_text: z.string().default(''),
  quality_report: z.any().optional(),
  index_ready_source: z.any().optional(),
});

export function computeDiffSummary(oldText, newText) {
  const oldLines = new Set(String(oldText || '').split(/(?<=[.।!?\n])\s+/).filter(Boolean));
  const newLines = new Set(String(newText || '').split(/(?<=[.।!?\n])\s+/).filter(Boolean));
  let added = 0;
  let removed = 0;
  for (const l of newLines) if (!oldLines.has(l)) added += 1;
  for (const l of oldLines) if (!newLines.has(l)) removed += 1;
  return {
    added_segments: added,
    removed_segments: removed,
    old_char_length: String(oldText || '').length,
    new_char_length: String(newText || '').length,
    summary: `+${added} / -${removed} segment(s) changed`,
  };
}

export class CollectionStorage {
  constructor({ pgPool = null, persistDir = null } = {}) {
    this.pgPool = pgPool;
    this.persistDir = persistDir;
    this.dbErrors = [];

    this.sources = new Map();
    this.documents = new Map();
    this.documentVersions = new Map(); // document_id -> Version[]
    this.ingestionJobs = [];
    this.extractionResults = [];
    this.sourceChangeHistory = [];

    for (const s of buildSeedCollectionSources()) {
      this.sources.set(s.source_id, s);
    }

    if (this.persistDir) {
      this._loadFromDisk();
    }
  }

  _loadFromDisk() {
    const file = path.join(this.persistDir, 'collection_state.json');
    if (!fs.existsSync(file)) return;
    try {
      const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
      for (const s of data.sources || []) this.sources.set(s.source_id, s);
      for (const d of data.documents || []) this.documents.set(d.document_id, d);
      for (const [docId, vers] of Object.entries(data.document_versions || {})) {
        this.documentVersions.set(docId, vers);
      }
      this.ingestionJobs = data.ingestion_jobs || [];
      this.sourceChangeHistory = data.source_change_history || [];
    } catch {
      // ignore corrupted snapshot
    }
  }

  _persistToDisk() {
    if (!this.persistDir) return;
    fs.mkdirSync(this.persistDir, { recursive: true });
    const file = path.join(this.persistDir, 'collection_state.json');
    fs.writeFileSync(
      file,
      JSON.stringify(
        {
          sources: Array.from(this.sources.values()),
          documents: Array.from(this.documents.values()),
          document_versions: Object.fromEntries(this.documentVersions.entries()),
          ingestion_jobs: this.ingestionJobs.slice(0, 200),
          source_change_history: this.sourceChangeHistory.slice(0, 200),
        },
        null,
        2
      )
    );
  }

  async _syncPg(sql, params) {
    if (!this.pgPool) return { ok: true, skipped: true };
    try {
      await this.pgPool.query(sql, params);
      return { ok: true };
    } catch (err) {
      this.dbErrors.push({
        at: new Date().toISOString(),
        error: err?.message || 'PostgreSQL write failed',
      });
      return { ok: false, error: err?.message || 'PostgreSQL write failed' };
    }
  }

  async upsertSource(sourceInput) {
    const parsed = CollectionSourceSchema.parse(sourceInput);
    this.sources.set(parsed.source_id, parsed);
    this._persistToDisk();

    await this._syncPg(
      `INSERT INTO collection_sources (
        source_id, source_name, official_url, issuing_authority, government_level,
        country, state, district, jurisdiction_code, department, subject,
        source_type, access_method, update_frequency, last_checked_at, last_successful_sync_at,
        reliability_class, document_stage, verification_status, active, terms_and_restrictions, last_known_failure
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
      ON CONFLICT (source_id) DO UPDATE SET
        last_checked_at = EXCLUDED.last_checked_at,
        last_successful_sync_at = EXCLUDED.last_successful_sync_at,
        active = EXCLUDED.active,
        last_known_failure = EXCLUDED.last_known_failure`,
      [
        parsed.source_id,
        parsed.source_name,
        parsed.official_url,
        parsed.issuing_authority,
        parsed.government_level,
        parsed.country,
        parsed.state,
        parsed.district,
        parsed.jurisdiction_code,
        parsed.department,
        parsed.subject,
        parsed.source_type,
        parsed.access_method,
        parsed.update_frequency,
        parsed.last_checked_at,
        parsed.last_successful_sync_at,
        parsed.reliability_class,
        parsed.document_stage,
        parsed.verification_status,
        parsed.active,
        parsed.terms_and_restrictions,
        parsed.last_known_failure,
      ]
    );

    return parsed;
  }

  getSource(sourceId) {
    return this.sources.get(sourceId) || null;
  }

  listSources({ activeOnly = false, jurisdictionCode = null } = {}) {
    return Array.from(this.sources.values()).filter((s) => {
      if (activeOnly && !s.active) return false;
      if (jurisdictionCode && s.jurisdiction_code !== jurisdictionCode) return false;
      return true;
    });
  }

  findDocumentBySourceAndUrl(sourceId, originalUrl) {
    for (const doc of this.documents.values()) {
      if (doc.source_id === sourceId && doc.original_url === originalUrl) return doc;
    }
    return null;
  }

  listDocuments({ sourceId = null, jurisdictionCode = null } = {}) {
    return Array.from(this.documents.values()).filter((d) => {
      if (sourceId && d.source_id !== sourceId) return false;
      if (jurisdictionCode && d.jurisdiction_code !== jurisdictionCode) return false;
      return true;
    });
  }

  getDocumentVersions(documentId) {
    return [...(this.documentVersions.get(documentId) || [])];
  }

  async saveVersionedDocument(docCandidate, sourceRecord) {
    const existing =
      this.documents.get(docCandidate.document_id) ||
      this.findDocumentBySourceAndUrl(docCandidate.source_id, docCandidate.original_url);

    // Build index-ready Part 1A KnowledgeSource output
    const buildIndexReady = (docObj) =>
      buildKnowledgeSourceContract({
        id: docObj.document_id,
        title: docObj.document_title,
        official_url: docObj.original_url,
        issuing_authority: docObj.issuing_authority,
        government_level: sourceRecord?.government_level || 'central',
        jurisdiction_code: docObj.jurisdiction_code,
        state: sourceRecord?.state ?? null,
        district: sourceRecord?.district ?? null,
        subjects: docObj.subject_tags.length ? docObj.subject_tags : [sourceRecord?.subject || 'public_services'],
        doc_type: docObj.document_type,
        publication_date: docObj.publication_date,
        effective_date: docObj.effective_date,
        last_checked_at: docObj.retrieved_at.slice(0, 10),
        last_updated_at: (docObj.last_modified_at || docObj.retrieved_at).slice(0, 10),
        authority_level: docObj.reliability_class === 'primary_official_legal' ? 'primary_statute' : 'official_portal',
        verification_status: 'ingested_unverified',
        retrieval_status: 'active',
        document_version: String(docObj.document_version),
        active_status: docObj.supersession_status === 'superseded' ? 'superseded' : 'active',
        content_en: docObj.content_text.slice(0, 3000) || docObj.document_title,
        content_hi_plain: docObj.content_text.slice(0, 3000) || docObj.document_title,
      });

    if (existing) {
      if (existing.content_hash === docCandidate.content_hash) {
        return { action: 'duplicate_skipped', document: existing, diff: null };
      }

      // Preserve historical version permanently!
      const priorSnapshot = {
        version_id: `VER-${existing.document_id}-v${existing.document_version}`,
        document_id: existing.document_id,
        document_version: existing.document_version,
        content_hash: existing.content_hash,
        content_text: existing.content_text,
        retrieved_at: existing.retrieved_at,
        verification_status: existing.verification_status,
        archived_at: new Date().toISOString(),
        supersession_status: 'superseded',
      };
      const prevVersions = this.documentVersions.get(existing.document_id) || [];
      this.documentVersions.set(existing.document_id, [...prevVersions, priorSnapshot]);

      const diff = computeDiffSummary(existing.content_text, docCandidate.content_text);
      const nextVersion = existing.document_version + 1;
      const updatedDoc = CollectionDocumentSchema.parse({
        ...docCandidate,
        document_id: existing.document_id,
        document_version: nextVersion,
        // Never automatically declare a changed document legally verified/effective
        verification_status: 'awaiting_review',
        lifecycle_status: 'awaiting_review',
        supersession_status: 'possible_amendment',
      });
      updatedDoc.index_ready_source = buildIndexReady(updatedDoc);
      this.documents.set(updatedDoc.document_id, updatedDoc);

      this.sourceChangeHistory.unshift({
        change_id: `CHG-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        source_id: updatedDoc.source_id,
        document_id: updatedDoc.document_id,
        from_version: existing.document_version,
        to_version: nextVersion,
        diff,
        possible_legal_change_flagged: true,
        detected_at: new Date().toISOString(),
      });
      this._persistToDisk();

      await this._syncPg(
        `INSERT INTO collection_document_versions (version_id, document_id, document_version, content_hash, content_text, verification_status, archived_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (version_id) DO NOTHING`,
        [
          priorSnapshot.version_id,
          priorSnapshot.document_id,
          priorSnapshot.document_version,
          priorSnapshot.content_hash,
          priorSnapshot.content_text,
          priorSnapshot.verification_status,
          priorSnapshot.archived_at,
        ]
      );
      await this._syncPg(
        `UPDATE collection_documents SET document_version=$2, content_hash=$3, content_text=$4, retrieved_at=$5, verification_status=$6, supersession_status=$7
         WHERE document_id=$1`,
        [
          updatedDoc.document_id,
          updatedDoc.document_version,
          updatedDoc.content_hash,
          updatedDoc.content_text,
          updatedDoc.retrieved_at,
          updatedDoc.verification_status,
          updatedDoc.supersession_status,
        ]
      );

      return { action: 'new_version_created', document: updatedDoc, previous_version: priorSnapshot, diff };
    }

    const created = CollectionDocumentSchema.parse({
      ...docCandidate,
      document_version: 1,
      verification_status: 'awaiting_review',
      lifecycle_status: docCandidate.lifecycle_status || 'indexed_ready',
    });
    created.index_ready_source = buildIndexReady(created);
    this.documents.set(created.document_id, created);
    this._persistToDisk();

    await this._syncPg(
      `INSERT INTO collection_documents (
        document_id, source_id, original_url, document_title, issuing_authority, document_type,
        publication_date, effective_date, expiry_date, retrieved_at, last_modified_at,
        document_version, content_hash, language, jurisdiction_code, subject_tags,
        extraction_status, supersession_status, verification_status, content_text
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
      ON CONFLICT (document_id) DO NOTHING`,
      [
        created.document_id,
        created.source_id,
        created.original_url,
        created.document_title,
        created.issuing_authority,
        created.document_type,
        created.publication_date,
        created.effective_date,
        created.expiry_date,
        created.retrieved_at,
        created.last_modified_at,
        created.document_version,
        created.content_hash,
        created.language,
        created.jurisdiction_code,
        created.subject_tags,
        created.extraction_status,
        created.supersession_status,
        created.verification_status,
        created.content_text,
      ]
    );

    return { action: 'created', document: created, diff: null };
  }

  async recordJob(job) {
    this.ingestionJobs.unshift(job);
    if (this.ingestionJobs.length > 200) this.ingestionJobs.pop();
    this._persistToDisk();

    await this._syncPg(
      `INSERT INTO collection_ingestion_jobs (
        job_id, source_id, started_at, finished_at, retrieved_count, succeeded_count, failed_count, error_info, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      ON CONFLICT (job_id) DO UPDATE SET status = EXCLUDED.status, finished_at = EXCLUDED.finished_at, error_info = EXCLUDED.error_info`,
      [
        job.job_id,
        job.source_id,
        job.started_at,
        job.finished_at,
        job.retrieved_count,
        job.succeeded_count,
        job.failed_count,
        job.error_info,
        job.status,
      ]
    );
    return job;
  }

  recordExtractionResult(res) {
    this.extractionResults.unshift(res);
    if (this.extractionResults.length > 200) this.extractionResults.pop();
  }

  getCoverageMetadata() {
    const sources = Array.from(this.sources.values());
    const docs = Array.from(this.documents.values());
    const byJurisdiction = {};
    for (const s of sources) {
      byJurisdiction[s.jurisdiction_code] = byJurisdiction[s.jurisdiction_code] || { sources: 0, documents: 0 };
      byJurisdiction[s.jurisdiction_code].sources += 1;
    }
    for (const d of docs) {
      byJurisdiction[d.jurisdiction_code] = byJurisdiction[d.jurisdiction_code] || { sources: 0, documents: 0 };
      byJurisdiction[d.jurisdiction_code].documents += 1;
    }
    return {
      total_sources: sources.length,
      active_sources: sources.filter((s) => s.active).length,
      total_documents: docs.length,
      awaiting_review_documents: docs.filter((d) => d.verification_status === 'awaiting_review').length,
      total_historical_versions: Array.from(this.documentVersions.values()).reduce((a, b) => a + b.length, 0),
      total_jobs: this.ingestionJobs.length,
      failed_jobs: this.ingestionJobs.filter((j) => j.status === 'failed').length,
      db_errors_count: this.dbErrors.length,
      by_jurisdiction: byJurisdiction,
      recent_changes: this.sourceChangeHistory.slice(0, 15),
    };
  }
}

let defaultCollectionStorageInstance = null;

export function getDefaultCollectionStorage() {
  if (!defaultCollectionStorageInstance) {
    defaultCollectionStorageInstance = new CollectionStorage();
  }
  return defaultCollectionStorageInstance;
}
