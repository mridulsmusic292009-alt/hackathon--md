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
export type NavTab = 'home' | 'cases' | 'documents' | 'directory' | 'sources' | 'settings' | 'signin';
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

export interface RelevanceInfo {
  total_score: number;
  keyword_score: number;
  semantic_score: number;
  authority_score: number;
  jurisdiction_score: number;
  freshness_score: number;
  matched_terms: string[];
}

export interface StructuredEvidence {
  evidence_id: string;
  document_id: string;
  source_id: string;
  document_title: string;
  issuing_authority: string;
  original_url: string;
  relevant_passage: string;
  page_number: number | null;
  section_or_heading: string | null;
  publication_date: string | null;
  effective_date: string | null;
  retrieval_date: string;
  jurisdiction: string;
  verification_status: string;
  document_version: string;
  relevance_info: RelevanceInfo;
  context_before?: string;
  context_after?: string;
  content_hash?: string;
  sanitized?: boolean;
  provider_id?: string;
}

export interface RetrievalPlan {
  primary_query: string;
  sub_queries: Array<{
    query: string;
    purpose: string;
    required_subjects: string[];
  }>;
  metadata_filters: Record<string, unknown>;
  multi_source_required: boolean;
  requires_external_research: boolean;
  external_research_reason: string | null;
}

export interface ContradictionItem {
  type:
    | 'conflicting_documents'
    | 'superseded_document'
    | 'potentially_outdated'
    | 'effective_vs_publication_mismatch'
    | 'draft_vs_final'
    | 'jurisdiction_mismatch'
    | 'historical_vs_current'
    | string;
  severity: 'info' | 'warning' | 'high' | string;
  document_ids: string[];
  description: string;
  requires_human_review?: boolean;
}

export interface FreshnessWarning {
  document_id: string;
  status: string;
  last_checked_at: string | null;
  effective_date: string | null;
  publication_date: string | null;
  message: string;
}

export interface ContradictionReport {
  has_contradictions: boolean;
  has_outdated_documents: boolean;
  contradictions: ContradictionItem[];
  freshness_warnings: FreshnessWarning[];
}

export interface ExternalResearchReport {
  provider_status:
    | 'live_search_ok'
    | 'live_search_disabled'
    | 'provider_unavailable'
    | 'provider_error'
    | string;
  used_live_search: boolean;
  discovered_sources: Array<{
    source_id: string;
    title: string;
    official_url: string;
    issuing_authority: string;
    jurisdiction?: string;
    jurisdiction_code?: string;
    publication_date?: string | null;
    retrieval_date?: string;
    verification_status: string;
    summary?: string;
  }>;
  rejected_sources_count: number;
  warnings: string[];
  retrieved_at?: string;
}

export interface RetrievalSearchResponse {
  query: string;
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  cache_hit: boolean;
  evidence: StructuredEvidence[];
  contradiction_report?: ContradictionReport;
  sanitization_warnings?: string[];
}

export interface ConflictWarning {
  id?: string;
  source_ids?: string[];
  field?: string;
  summary_en?: string;
  summary_hi?: string;
  description?: string;
}

export type SourceBindingTier =
  | 'binding_legislation_and_rules'
  | 'government_notification'
  | 'official_procedural_guidance'
  | 'departmental_explanation'
  | 'institutional_guidance'
  | 'secondary_commentary';

export type ReliabilityOutcome =
  | 'supported_by_official_information'
  | 'partially_verified'
  | 'more_information_required'
  | 'conflicting_information_found'
  | 'no_sufficiently_reliable_source_found';

export interface SituationAnalysis {
  what_happened: string;
  who_is_involved: string[];
  citizen_goal: string;
  applicable_jurisdiction: {
    level: string;
    state: string | null;
    district: string | null;
    verified: boolean;
    jurisdiction_codes: string[];
  };
  responsible_authorities: string[];
  missing_information: string[];
  urgency: 'normal' | 'urgent' | 'immediate';
  connected_issues: Array<{
    id: string;
    subject: string;
    title: string;
    relationship_note: string;
  }>;
  available_evidence: Array<{
    document_id: string;
    source_id: string;
    title: string;
    verification_status: string;
  }>;
  needs_verification: string[];
  language: 'hi' | 'hinglish' | 'en';
}

export interface JurisdictionApplicability {
  primary_jurisdiction_level: string;
  state: string | null;
  district: string | null;
  jurisdiction_verified: boolean;
  target_jurisdiction_codes: string[];
  applicable_authority_tiers: string[];
  document_applicability: Array<{
    document_id: string;
    source_id: string;
    title: string;
    jurisdiction_code: string;
    applicability_status: string;
    legally_applicable: boolean;
    reason: string;
  }>;
  inapplicable_document_ids: string[];
  material_missing_facts: string[];
}

export interface EvidenceReasoning {
  claim_evidence_map: Array<{
    claim_location: string;
    claim_text: string;
    supporting_source_ids: string[];
    supporting_evidence_ids: string[];
    binding_tier: SourceBindingTier;
    effective_date: string | null;
    document_version: string;
    legally_applicable: boolean;
  }>;
  rejected_claims: Array<{
    claim_location: string;
    claim_text: string;
    rejected_citations: Array<{ id: string; reason: string }>;
  }>;
  applicable_sources_summary: Array<{
    source_id: string;
    title: string;
    binding_tier: SourceBindingTier;
    effective_date: string | null;
    document_version: string;
    active_status: string;
    verification_status: string;
    legally_applicable: boolean;
  }>;
  superseded_or_outdated_warnings: ContradictionItem[];
  conflicting_sources: ContradictionItem[];
  missing_evidence_areas: string[];
  has_unsupported_claims: boolean;
}

export interface DecisionPlan {
  what_it_means: string;
  verified_information_applicable: Array<{
    source_id: string;
    title: string;
    binding_tier: SourceBindingTier;
    effective_date: string | null;
    document_version: string;
  }>;
  available_options: Array<{
    title: string;
    explanation: string;
    supporting_source_ids: string[];
  }>;
  relevant_authorities: Array<{
    name: string;
    jurisdiction_code: string;
    category: string;
    access: string;
    official_url: string | null;
  }>;
  ordered_next_steps: Array<{
    step: number;
    title: string;
    action: string;
    authority_or_portal: string;
    if_blocked: string;
    supporting_source_ids: string[];
  }>;
  required_documents_and_info: Array<{
    label: string;
    requirement_level: string;
    where_to_get: string;
  }>;
  human_assistance: {
    recommended: boolean;
    urgency: string;
    reason: string;
    verified_channels: string[];
  };
  remaining_uncertainties: string[];
}

export interface ClarificationPlanQuestion {
  id: string;
  question: string;
  why_needed: string;
  material_impact: string;
  quick_options: string[];
  requests_sensitive_credentials: boolean;
}

export interface ClarificationPlan {
  needs_clarification: boolean;
  can_proceed_with_partial_info: boolean;
  questions: ClarificationPlanQuestion[];
}

export interface ReliabilityAssessment {
  outcome: ReliabilityOutcome;
  label: string;
  explanation: string;
  factors: Record<string, string>;
  contains_percentage_scores: boolean;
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
  structured_evidence?: StructuredEvidence[];
  retrieval_plan?: RetrievalPlan;
  contradiction_report?: ContradictionReport;
  external_research_report?: ExternalResearchReport;
  sanitization_warnings?: string[];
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
  situation_analysis?: SituationAnalysis;
  jurisdiction_applicability?: JurisdictionApplicability;
  evidence_reasoning?: EvidenceReasoning;
  decision_plan?: DecisionPlan;
  clarification_plan?: ClarificationPlan;
  reliability_assessment?: ReliabilityAssessment;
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
  districtChoice?: string;
  localAuthorityTier?: string;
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

export type ReminderKind =
  | 'citizen_follow_up'
  | 'verified_official_deadline'
  | 'document_preparation'
  | 'pending_action'
  | 'authority_follow_up';

export interface CaseReminder {
  id: string;
  case_id: string;
  title: string;
  due_date: string;
  note?: string;
  completed: boolean;
  reminder_type?: ReminderKind;
  is_official_deadline?: boolean;
  source_id?: string | null;
  server_reminder_id?: string;
}

export interface CitizenCase {
  id: string;
  server_case_id?: string;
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
  user_notes?: string[];
}

export type SchemeEligibilityStatus =
  | 'potentially_eligible'
  | 'additional_information_required'
  | 'not_enough_evidence_to_determine'
  | 'apparently_not_eligible';

export interface SchemeItem {
  scheme_id: string;
  official_scheme_name: string;
  issuing_department: string;
  jurisdiction: string;
  eligibility_criteria: string;
  required_documents: string[];
  application_process: string;
  benefits: string;
  important_dates: string;
  official_application_url: string;
  source_id: string;
  verification_status: string;
  eligibility_assessment: {
    status: SchemeEligibilityStatus;
    reason: string;
    missing_criteria: string[];
    guarantees_approval: boolean;
  };
}

export interface SchemeAssistResponse {
  total: number;
  schemes: SchemeItem[];
  overall_outcome: SchemeEligibilityStatus;
  guarantees_approval?: boolean;
  notice?: string;
}

export interface ActionCentreAuthority {
  id: string;
  name: string;
  description: string;
  category: string;
  institution_group: string;
  level: string;
  jurisdiction_code: string;
  service_scope: string;
  phone_number: string | null;
  operating_hours: string | null;
  address_or_access: string;
  official_source_url: string;
  source_name?: string;
  last_verified_at: string;
  verification_status: string;
}

export interface ActionCentreAuthoritiesResponse {
  jurisdiction_verified: boolean;
  coverage_note: string;
  total: number;
  authorities: ActionCentreAuthority[];
}

export interface PreparedDraftResponse extends DraftResponse {
  requested_draft_type?: string;
  resolved_draft_type?: string;
  submitted_externally?: boolean;
  is_legal_advice?: boolean;
  editable_placeholders?: string[];
  missing_details?: string[];
  sources?: Array<{
    id: string;
    title: string;
    official_url: string;
    issuing_authority: string;
  }>;
  disclaimer?: string;
}

export interface SavedCitizenDraft {
  id: string;
  case_id?: string | null;
  draft_type: string;
  title: string;
  content: string;
  language: UILanguage;
  official_portal_url: string;
  submission_instructions: string;
  source_ids: string[];
  updated_at: string;
}

export type StateCoverageStatus =
  | 'not_researched'
  | 'sources_identified'
  | 'sources_collected'
  | 'processing'
  | 'awaiting_verification'
  | 'partially_covered'
  | 'verified_for_specified_subjects'
  | 'periodic_review_required';

export type LocalAuthorityTier =
  | 'district'
  | 'municipal'
  | 'panchayat'
  | 'state_department'
  | 'public_authority'
  | 'court_tribunal';

export interface JurisdictionCoverageItem {
  jurisdiction_code: string;
  name_en: string;
  level: string;
  status: StateCoverageStatus;
  state_verified: boolean;
  verified_sources_count: number;
  collected_unverified_count: number;
  directory_contacts_count: number;
  supported_subjects: string[];
  has_state_package?: boolean;
  registered_provider_id?: string | null;
  official_portal_url: string | null;
}

export interface AllIndiaCoverageReport {
  generated_at: string;
  total_tracked_jurisdictions: number;
  verified_jurisdictions_count: number;
  verified_jurisdiction_codes: string[];
  pan_india_fully_verified: boolean;
  local_governance_tiers: string[];
  status_breakdown: Record<string, number>;
  jurisdictions: JurisdictionCoverageItem[];
}

export interface PaginatedJurisdictionsResponse {
  low_bandwidth_mode: boolean;
  cache_policy: 'public_safe_only' | 'private_no_store';
  retry_recommended_on_network_drop: boolean;
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  items: Array<JurisdictionRegistryItem & { coverage?: JurisdictionCoverageItem }>;
}

export interface SupportedLanguageInfo {
  code: string;
  name: string;
  script: string;
  support_tier: 'full_verified' | 'retrieval_assisted';
}

export interface MultilingualSupportReport {
  evaluated_at: string;
  total_supported_languages: number;
  languages: SupportedLanguageInfo[];
  full_verified_count: number;
  retrieval_assisted_count: number;
  honest_note: string;
}

export interface VoiceCapabilitiesReport {
  adapters: {
    browser_web_speech: { stt: boolean; tts: boolean };
    bhashini_ulca: { configured: boolean };
    typed_fallback: { always_available: boolean };
  };
  stores_voice_recordings: boolean;
  default_fallback: string;
}
