import crypto from 'node:crypto';
import { getDefaultCollectionStorage, computeDiffSummary } from '../collection/storage.js';

export class KnowledgeMaintenanceEngine {
  constructor({ storage = getDefaultCollectionStorage() } = {}) {
    this.storage = storage;
    this.reviewQueue = [];
    this.updateHistory = [];
  }

  compareDocumentVersions(documentId) {
    const current = this.storage.documents.get(documentId);
    if (!current) return null;
    const versions = this.storage.getDocumentVersions(documentId);
    const prior = versions[versions.length - 1] || null;
    const diff = prior ? computeDiffSummary(prior.content_text, current.content_text) : null;

    return {
      document_id: documentId,
      current_version: current.document_version,
      prior_version: prior?.document_version || null,
      publication_date: current.publication_date,
      effective_date: current.effective_date,
      retrieved_at: current.retrieved_at,
      diff,
      verification_status: current.verification_status,
      // Crucial legal accuracy rules:
      changed_webpage_not_auto_law_change: true,
      newly_published_not_auto_superseding: true,
      legal_applicability_requires_verification: true,
    };
  }

  enqueueForReview({ document_id, source_id, reason, change_type = 'content_change' } = {}) {
    const item = {
      review_id: `REV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      document_id,
      source_id,
      reason: String(reason || 'Document change detected; manual legal verification required.'),
      change_type,
      status: 'pending_review',
      created_at: new Date().toISOString(),
    };
    this.reviewQueue.unshift(item);
    return item;
  }

  getReviewQueue({ pendingOnly = true } = {}) {
    return pendingOnly
      ? this.reviewQueue.filter((r) => r.status === 'pending_review')
      : [...this.reviewQueue];
  }

  submitReverification({ review_id, reviewer_id = 'reviewer', decision, notes = '' } = {}) {
    const allowed = ['confirmed_current', 'superseded', 'needs_correction', 'rejected'];
    if (!allowed.includes(decision)) {
      throw new Error(`Invalid review decision "${decision}"`);
    }
    const entry = this.reviewQueue.find((r) => r.review_id === review_id);
    if (!entry) return null;

    entry.status = decision;
    entry.reviewed_at = new Date().toISOString();
    entry.reviewer_id = String(reviewer_id);
    entry.notes = String(notes).slice(0, 500);

    if (entry.document_id && this.storage.documents.has(entry.document_id)) {
      const doc = this.storage.documents.get(entry.document_id);
      if (decision === 'confirmed_current') {
        doc.verification_status = 'official_source_confirmed';
        doc.supersession_status = 'current';
      } else if (decision === 'superseded') {
        doc.supersession_status = 'superseded';
      }
    }

    const auditEntry = {
      audit_id: `AUD-${Date.now().toString(36).toUpperCase()}`,
      review_id,
      document_id: entry.document_id,
      source_id: entry.source_id,
      decision,
      reviewer_id: entry.reviewer_id,
      notes: entry.notes,
      recorded_at: entry.reviewed_at,
    };
    this.updateHistory.unshift(auditEntry);
    return auditEntry;
  }

  getMaintenanceDashboard() {
    const sources = this.storage.listSources();
    const unavailableSources = sources.filter((s) => !s.active);
    const failedJobs = (this.storage.ingestionJobs || []).filter((j) => j.status === 'failed');

    return {
      total_monitored_sources: sources.length,
      active_sources: sources.filter((s) => s.active).length,
      unavailable_sources_count: unavailableSources.length,
      unavailable_sources: unavailableSources.map((s) => ({
        source_id: s.source_id,
        official_url: s.official_url,
        last_known_failure: s.last_known_failure,
      })),
      failed_ingestion_alerts_count: failedJobs.length,
      failed_ingestion_alerts: failedJobs.slice(0, 10),
      pending_review_queue_count: this.getReviewQueue({ pendingOnly: true }).length,
      review_queue: this.getReviewQueue({ pendingOnly: false }).slice(0, 20),
      update_history: this.updateHistory.slice(0, 20),
    };
  }
}

let defaultMaintEngine = null;

export function getDefaultMaintenanceEngine() {
  if (!defaultMaintEngine) {
    defaultMaintEngine = new KnowledgeMaintenanceEngine();
  }
  return defaultMaintEngine;
}
