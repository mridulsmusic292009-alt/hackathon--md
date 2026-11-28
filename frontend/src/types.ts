export type UILanguage = 'hi' | 'en';
export type TextScale = 'normal' | 'large' | 'xlarge';
export type ActionIntent =
  | 'new'
  | 'explain_step'
  | 'simpler'
  | 'summarize'
  | 'correct'
  | 'add_detail'
  | 'translate';
export type ResponseMode = 'simple' | 'detailed' | 'quick_action';
export type NavTab = 'home' | 'cases' | 'documents' | 'directory' | 'sources' | 'settings';
export type OrchestrationAction =
  | 'answer_with_verified_info'
  | 'search_existing_rag'
  | 'search_multiple_collections'
  | 'ask_clarifying_question'
  | 'request_external_research'
  | 'refer_human_authority'
  | 'return_limitation_notice';

export interface DirectoryContact {
  id: string;
  service_name_en: string;
  service_name_hi: string;
  description_en?: string;
  description_hi?: string;
  category: string;
  domains?: string[];
  level?: 'national' | 'state' | 'district';
  service_type?: 'helpline' | 'portal' | 'office' | 'info';
  phone_number: string | null;
  operating_hours: string | null;
  address_or_access: string;
  jurisdiction_code: string;
  is_emergency: boolean;
  official_source_url: string;
  source_name?: string;
  last_verified_at: string;
  verification_status: string;
}

export interface LegalSourceRef {
  id: string;
  title: string;
  act_or_notification_no?: string | null;
  section_or_page: string;
  issuing_authority: string;
  jurisdiction: string;
  effective_date: string;
  amendment_status: string;
  last_verified_at: string;
  official_url: string;
}

export interface LegalSourceDetail {
  id: string;
  title: string;
  doc_type: string;
  source_category: 'legislation' | 'scheme' | 'portal' | 'notification';
  domain_tag?: string;
  category_domain?: string;
  act_or_notification_no?: string | null;
  section_ref: string;
  issuing_authority: string;
  jurisdiction_code: string;
  effective_date: string;
  amendment_status: string;
  review_status: string;
  last_verified_at: string;
  days_since_verified: number | null;
  verification_warning: boolean;
  official_url: string;
  content_en: string;
  content_hi_plain: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  why_needed: string;
  requirement_level: 'source_specified' | 'commonly_useful';
  where_to_get: string;
  source_ids: string[];
}

export interface VerificationBadge {
  code: string;
  label: string;
  tone: 'verified' | 'warning' | 'info' | 'attention';
}

export interface VerificationSummary {
  badges: VerificationBadge[];
  source_count: number;
  epistemic_breakdown: {
    known: string;
    depends_on_facts: string;
    needs_verification: string;
  };
}

export interface DetectedIssue {
  domain: string;
  sub_issue?: string;
  title: string;
  summary: string;
  recommended_route: string;
  source_ids: string[];
}

export interface ConnectedIssue {
  id: string;
  subject: string;
  domain_hint?: string | null;
  sub_issue?: string | null;
  title_en: string;
  title_hi: string;
  summary_en?: string;
  summary_hi?: string;
  drafts?: string[];
}

export interface QueryUnderstanding {
  user_intent: string;
  problem_description: string;
  language: 'hi' | 'hinglish' | 'en';
  script_language: string;
  relevant_entities: string[];
  people_and_institutions: string[];
  dates_and_circumstances: string[];
  applicable_jurisdiction: {
    level: string;
    state: string | null;
    state_code?: string | null;
    district: string | null;
    local_tier?: string | null;
    verified: boolean;
    jurisdiction_codes: string[];
    note?: string;
  };
  missing_information: string[];
  connected_issues: ConnectedIssue[];
  potential_urgency: 'normal' | 'urgent' | 'immediate';
  required_knowledge_and_evidence: {
    subjects: string[];
    evidence_types: string[];
    needs_current_information: boolean;
    current_info_reason?: string | null;
  };
  suggested_next_action: OrchestrationAction;
  follow_up_intent?: string;
  used_llm_analysis?: boolean;
}

export interface OrchestrationDecision {
  action: OrchestrationAction;
  reason: string;
  selected_providers: string[];
  clarifying_question_id?: string | null;
  requires_external_research: boolean;
  human_authority_referral: boolean;
  confidence_basis: string;
  fallback_used: boolean;
  retrieval_errors: Array<{ provider_id: string; error: string }>;
}

export interface RetrievedPassage {
  source_id: string;
  source_name: string;
  official_url: string;
  authority_level?: string;
  verification_status: string;
  passage_id: string;
  section: string;
  excerpt_en: string;
  excerpt_hi: string;
  score?: number;
}

export interface EvidenceReference {
  source_id: string;
  passage_id: string;
  title: string;
  section_or_page: string;
  official_url: string;
  authority_level: string;
  verification_status: string;
  excerpt: string;
  score: number;
  provider_id: string;
}

export interface SupersededNotice {
  historical_source_id: string;
  historical_title: string;
  superseded_by_id: string;
  status: string;
  effective_transition_date: string;
  explanation_en: string;
  explanation_hi: string;
}

export interface DiscoveredSource {
  source_id: string;
  title: string;
  official_url: string;
  issuing_authority: string;
  jurisdiction_code: string;
  verification_status: string;
  is_newly_discovered?: boolean;
  summary: string;
}

export interface ConflictWarning {
  id?: string;
  source_ids?: string[];
  field?: string;
  summary_en?: string;
  summary_hi?: string;
  description?: string;
}

export interface JurisdictionRegistryItem {
  code: string;
  slug: string;
  level: 'central' | 'state' | 'ut' | string;
  name_en: string;
  name_hi: string;
  official_portal_url?: string;
  state_verified: boolean;
  central_laws_applicable?: boolean;
}

export interface WorkflowStep {
  step: number;
  title: string;
  action: string;
  where: string;
  what_to_say: string;
  documents_or_info: string[];
  what_happens_next: string;
  if_it_does_not_work: string;
  source_ids: string[];
}

export interface GuidedIntakeContext {
  started_when?: string;
  department_or_party?: string;
  already_applied?: string;
  written_response?: string;
}

export interface EmergencyResponse {
  status: 'emergency';
  mode: 'verified_static_emergency';
  urgency: 'immediate';
  alert_type?: string;
  language: string;
  summary: string;
  safety_message: string;
  emergency_contacts: DirectoryContact[];
  immediate_steps: string[];
  can_continue_to_legal_info: boolean;
  limitations: string[];
}

export interface ClarificationResponse {
  status: 'needs_clarification';
  mode: 'gemini_live' | 'local_fallback';
  language: string;
  pii_redacted: boolean;
  problem_summary: string;
  detected_domain: string;
  urgency: 'normal';
  clarifying_question: {
    id: string;
    question: string;
    quick_options: string[];
  };
}

export interface GuidanceResponse {
  status: 'guidance_ready' | 'unverified_jurisdiction' | 'insufficient_sources';
  mode: 'gemini_live' | 'local_fallback';
  language: 'hi' | 'hinglish' | 'en';
  response_mode?: ResponseMode;
  follow_up_mode?: string;
  pii_redacted: boolean;
  redacted_pii_types?: string[];
  problem_summary: string;
  detected_issues?: DetectedIssue[];
  urgency: 'normal' | 'urgent';
  safety_strip?: {
    message: string;
    contacts: DirectoryContact[];
  } | null;
  safety_alert?: {
    alert_type: string;
    message: string;
    contacts: DirectoryContact[];
  } | null;
  jurisdiction: {
    level: string;
    state: string | null;
    state_code?: string | null;
    district: string | null;
    local_tier?: string | null;
    verified: boolean;
    note?: string;
  };
  what_this_means: string;
  rights_and_options: Array<{
    title: string;
    plain_explanation: string;
    source_ids: string[];
  }>;
  recommended_route: {
    route_type: string;
    label: string;
    distinction_note?: string;
  };
  what_to_do_first: string;
  workflow_steps: WorkflowStep[];
  contacts: DirectoryContact[];
  draft_capability: {
    available: boolean;
    draft_types: string[];
  };
  human_referral: {
    recommended: boolean;
    reason: string;
  };
  uncertainty_notes?: string[];
  verification_summary?: VerificationSummary;
  document_checklist?: ChecklistItem[];
  sources: LegalSourceRef[];
  limitations: string[];
  query_understanding?: QueryUnderstanding;
  orchestration_decision?: OrchestrationDecision;
  evidence_references?: EvidenceReference[];
  retrieved_passages?: RetrievedPassage[];
  superseded_notices?: SupersededNotice[];
  discovered_sources?: DiscoveredSource[];
  conflict_warnings?: ConflictWarning[];
  retrieval_metadata?: {
    pipeline?: string;
    detected_subjects?: string[];
    detected_script?: string;
    entities?: string[];
    local_governance_tier?: string | null;
    discovery_status?: string;
  };
}

export type GuideApiResponse = EmergencyResponse | ClarificationResponse | GuidanceResponse;

export interface HealthResponse {
  ok: boolean;
  ai_mode: 'gemini_live' | 'local_fallback';
  rag_store: 'pgvector' | 'local_json';
  verified_jurisdictions: string[];
  domains_count?: number;
  sources_count?: number;
  directory_count?: number;
  universal_knowledge?: {
    total_registry_sources: number;
    tracked_jurisdictions_count: number;
    retrieval_engine: string;
  };
  privacy_policy?: {
    stores_citizen_conversations: boolean;
    gemini_server_storage: boolean;
    pii_redaction_before_ai: boolean;
    redacted_request_logging: boolean;
  };
}

export interface DraftResponse {
  draft_type: string;
  is_draft_only?: boolean;
  title: string;
  fields_to_confirm?: string[];
  submission_instructions: string;
  official_portal_url: string;
  source_ids: string[];
  content: string;
}

export interface DomainInfo {
  id: string;
  code: string;
  label_en: string;
  label_hi: string;
  name_en: string;
  name_hi: string;
  description_en?: string;
  group?: string;
  aliases?: string[];
}

export interface UIPrefs {
  lang: UILanguage;
  highContrast: boolean;
  textScale: TextScale;
  locationChoice: string;
  responseMode: ResponseMode;
}

export type CaseStatus =
  | 'new'
  | 'understanding'
  | 'action_required'
  | 'waiting_response'
  | 'follow_up_required'
  | 'resolved'
  | 'archived';

export type TimelineProvenance = 'haq_guidance' | 'citizen_entry' | 'official_source_verified';

export interface TimelineEntry {
  id: string;
  title: string;
  date: string;
  reference_number?: string;
  department?: string;
  response_summary?: string;
  next_follow_up_date?: string;
  notes?: string;
  completed: boolean;
  provenance: TimelineProvenance;
  source_ids?: string[];
}

export interface CaseChecklistStateItem {
  id: string;
  label: string;
  why_needed: string;
  requirement_level: 'source_specified' | 'commonly_useful' | 'custom';
  where_to_get: string;
  source_ids: string[];
  status: 'available' | 'unavailable' | 'not_applicable';
  obtained_from?: string;
}

export interface CaseReminder {
  id: string;
  case_id: string;
  title: string;
  due_date: string;
  note?: string;
  completed: boolean;
}

export interface CitizenCase {
  id: string;
  title: string;
  summary: string;
  domains: string[];
  sub_issues: string[];
  jurisdiction_state: string | null;
  jurisdiction_district: string | null;
  jurisdiction_verified: boolean;
  language: UILanguage;
  status: CaseStatus;
  recommended_route_label?: string;
  created_at: string;
  updated_at: string;
  intake_context?: GuidedIntakeContext;
  guidance_snapshot?: GuidanceResponse;
  timeline: TimelineEntry[];
  checklist: CaseChecklistStateItem[];
  reminders: CaseReminder[];
}
