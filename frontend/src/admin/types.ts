export type AdminSection =
  | 'overview'
  | 'sources'
  | 'documents'
  | 'jobs'
  | 'coverage'
  | 'settings';

export type GovernmentLevel =
  | 'central'
  | 'state'
  | 'ut'
  | 'district'
  | 'municipal'
  | 'panchayat'
  | 'court_tribunal'
  | 'public_authority';

export type SourceType =
  | 'official_website'
  | 'official_api'
  | 'document_repository'
  | 'gazette'
  | 'pdf_document'
  | 'structured_dataset'
  | 'circular_repository'
  | 'public_service_portal';

export type AccessMethod =
  | 'html_page'
  | 'rest_api'
  | 'pdf_download'
  | 'structured_feed'
  | 'dataset_import'
  | 'manual_upload';

export type UpdateFrequency = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'manual';

export type SourceReliabilityClass =
  | 'primary_official_legal'
  | 'official_government_explanatory'
  | 'official_service_procedural'
  | 'authoritative_institutional'
  | 'secondary_explanatory'
  | 'unverified_or_unsupported';

export type DocumentStage =
  | 'enacted_final'
  | 'draft_or_proposed'
  | 'operational_guideline'
  | 'announcement_only'
  | 'historical_superseded';

export type SourceVerificationStatus =
  | 'official_source_confirmed'
  | 'awaiting_review'
  | 'reviewed'
  | 'unverified';

export interface CollectionSource {
  source_id: string;
  source_name: string;
  official_url: string;
  issuing_authority: string;
  government_level: GovernmentLevel;
  country: string;
  state: string | null;
  district: string | null;
  jurisdiction_code: string;
  department: string;
  subject: string;
  source_type: SourceType;
  access_method: AccessMethod;
  update_frequency: UpdateFrequency;
  last_checked_at: string | null;
  last_successful_sync_at: string | null;
  reliability_class: SourceReliabilityClass;
  document_stage: DocumentStage;
  verification_status: SourceVerificationStatus;
  active: boolean;
  terms_and_restrictions: string;
  last_known_failure: string | null;
  format_hint?: 'html' | 'pdf' | 'text' | 'json' | 'csv' | 'xml' | 'api' | 'dataset';
}

export interface CollectionSourcePayload {
  source_id: string;
  source_name: string;
  official_url: string;
  issuing_authority: string;
  government_level: GovernmentLevel;
  country?: string;
  state?: string | null;
  district?: string | null;
  jurisdiction_code: string;
  department: string;
  subject: string;
  source_type: SourceType;
  access_method: AccessMethod;
  update_frequency: UpdateFrequency;
  last_checked_at?: string | null;
  last_successful_sync_at?: string | null;
  reliability_class: SourceReliabilityClass;
  document_stage: DocumentStage;
  verification_status: SourceVerificationStatus;
  active: boolean;
  terms_and_restrictions?: string;
  last_known_failure?: string | null;
  format_hint?: 'html' | 'pdf' | 'text' | 'json' | 'csv' | 'xml' | 'api' | 'dataset';
}

export interface DocumentQualityReport {
  passed?: boolean;
  issues?: string[];
  warnings?: string[];
  checks?: Record<string, boolean>;
}

export interface CollectionDocument {
  document_id: string;
  source_id: string;
  original_url: string;
  document_title: string;
  issuing_authority: string;
  document_type: string;
  publication_date: string | null;
  effective_date: string | null;
  expiry_date: string | null;
  retrieved_at: string;
  last_modified_at: string | null;
  document_version: number;
  content_hash: string;
  language: string;
  jurisdiction_code: string;
  subject_tags: string[];
  extraction_status: string;
  supersession_status: 'current' | 'possible_amendment' | 'superseded';
  verification_status: 'awaiting_review' | 'reviewed' | 'official_source_confirmed';
  lifecycle_status: string;
  reliability_class: string;
  document_stage: string;
  content_text: string;
  quality_report?: DocumentQualityReport;
}

export interface DocumentVersion {
  version_id: string;
  document_id: string;
  document_version: number;
  content_hash: string;
  content_text: string;
  retrieved_at: string;
  verification_status: string;
  archived_at: string;
  supersession_status: string;
}

export interface IngestionJob {
  job_id: string;
  source_id: string;
  started_at: string;
  finished_at: string | null;
  retrieved_count: number;
  succeeded_count: number;
  failed_count: number;
  duplicate_count?: number;
  error_info: string | null;
  status: string;
  status_code?: number;
  trigger_type?: string;
  transient_error?: boolean;
}

export interface SourceChangeEntry {
  change_id: string;
  source_id: string;
  document_id: string;
  from_version: number;
  to_version: number;
  diff?: {
    added_segments?: number;
    removed_segments?: number;
    old_char_length?: number;
    new_char_length?: number;
    summary?: string;
  } | null;
  possible_legal_change_flagged?: boolean;
  detected_at: string;
}

export interface JurisdictionCoverageCount {
  sources: number;
  documents: number;
}

export interface CoverageMetadata {
  total_sources: number;
  active_sources: number;
  total_documents: number;
  awaiting_review_documents: number;
  total_historical_versions: number;
  total_jobs: number;
  failed_jobs: number;
  db_errors_count: number;
  by_jurisdiction: Record<string, JurisdictionCoverageCount>;
  recent_changes: SourceChangeEntry[];
}

export interface IngestOutcome {
  ok: boolean;
  job: IngestionJob;
  action?: string;
  document?: CollectionDocument;
  previous_version?: DocumentVersion | null;
  diff?: SourceChangeEntry['diff'];
  error?: string;
  source_unavailable?: boolean;
}

export interface MonitorRunResultItem {
  source_id: string;
  ok: boolean;
  action: string | null;
  error: string | null;
}

export interface MonitorRunSummary {
  ran_at: string;
  checked_count: number;
  succeeded_count: number;
  failed_count: number;
  results: MonitorRunResultItem[];
}
