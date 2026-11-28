-- Haq (हक़) Legal Knowledge & Public-Service Directory Schema (v2 — Extensible Domains & States)
-- Target: PostgreSQL 16+ with pgvector (Supabase compatible)
-- PRIVACY RULE: Zero tables for citizen chat histories or personal complaints.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS knowledge_domains (
    code TEXT PRIMARY KEY,
    name_en TEXT NOT NULL,
    name_hi TEXT NOT NULL,
    description_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jurisdictions (
    code TEXT PRIMARY KEY, -- e.g., IN-CENTRAL, IN-UP, IN-UP-LKO
    level TEXT NOT NULL CHECK (level IN ('central', 'state', 'ut', 'district')),
    name_en TEXT NOT NULL,
    name_hi TEXT NOT NULL,
    parent_code TEXT REFERENCES jurisdictions(code),
    mvp_verified BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS legal_documents (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    doc_type TEXT NOT NULL CHECK (doc_type IN ('constitution', 'act', 'rule', 'notification', 'judgment', 'scheme', 'circular', 'portal_guide')),
    act_or_notification_no TEXT,
    issuing_authority TEXT NOT NULL,
    jurisdiction_code TEXT NOT NULL REFERENCES jurisdictions(code),
    publication_date DATE,
    effective_date DATE,
    amendment_status TEXT NOT NULL CHECK (amendment_status IN ('in_force', 'amended', 'repealed', 'superseded')),
    superseded_by_id TEXT REFERENCES legal_documents(id),
    official_url TEXT NOT NULL,
    source_version TEXT NOT NULL,
    last_verified_at DATE NOT NULL,
    review_status TEXT NOT NULL CHECK (review_status IN ('draft', 'legal_reviewed', 'verified')),
    reviewer_note TEXT
);

CREATE TABLE IF NOT EXISTS legal_chunks (
    id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES legal_documents(id) ON DELETE CASCADE,
    section_ref TEXT NOT NULL,
    domain_tag TEXT NOT NULL REFERENCES knowledge_domains(code),
    category_domain TEXT REFERENCES knowledge_domains(code),
    content_en TEXT NOT NULL,
    content_hi_plain TEXT NOT NULL,
    colloquial_keywords TEXT NOT NULL DEFAULT '',
    embedding vector(768), -- gemini-embedding-001 (MRL 768 dims, L2-normalized)
    search_tsv tsvector GENERATED ALWAYS AS (
        to_tsvector('simple', coalesce(section_ref, '') || ' ' || coalesce(content_en, '') || ' ' || coalesce(colloquial_keywords, ''))
    ) STORED
);

CREATE TABLE IF NOT EXISTS public_authorities (
    id TEXT PRIMARY KEY,
    name_en TEXT NOT NULL,
    name_hi TEXT NOT NULL,
    authority_type TEXT NOT NULL CHECK (authority_type IN ('central_ministry', 'state_dept', 'district_office', 'police', 'legal_aid', 'commission', 'support_centre', 'regulator')),
    jurisdiction_code TEXT NOT NULL REFERENCES jurisdictions(code),
    official_url TEXT NOT NULL,
    last_verified_at DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS official_portals (
    id TEXT PRIMARY KEY,
    name_en TEXT NOT NULL,
    name_hi TEXT NOT NULL,
    portal_type TEXT NOT NULL,
    jurisdiction_code TEXT NOT NULL REFERENCES jurisdictions(code),
    url TEXT NOT NULL,
    eligibility_scope TEXT NOT NULL,
    last_verified_at DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS service_directory (
    id TEXT PRIMARY KEY,
    authority_id TEXT REFERENCES public_authorities(id),
    service_name_en TEXT NOT NULL,
    service_name_hi TEXT NOT NULL,
    description_en TEXT NOT NULL DEFAULT '',
    description_hi TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    domains TEXT[] NOT NULL DEFAULT '{}',
    level TEXT NOT NULL DEFAULT 'national' CHECK (level IN ('national', 'state', 'district')),
    phone_number TEXT,
    operating_hours TEXT,
    address_or_access TEXT NOT NULL,
    jurisdiction_code TEXT NOT NULL REFERENCES jurisdictions(code),
    is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
    official_source_url TEXT NOT NULL,
    source_name TEXT NOT NULL DEFAULT '',
    last_verified_at DATE NOT NULL,
    verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'needs_recheck'))
);

CREATE TABLE IF NOT EXISTS procedure_templates (
    id TEXT PRIMARY KEY,
    domain_tag TEXT NOT NULL REFERENCES knowledge_domains(code),
    route_type TEXT NOT NULL,
    jurisdiction_code TEXT NOT NULL REFERENCES jurisdictions(code),
    authority_id TEXT REFERENCES public_authorities(id),
    portal_id TEXT REFERENCES official_portals(id),
    steps_json JSONB NOT NULL,
    draft_template_type TEXT,
    last_verified_at DATE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_legal_chunks_embedding ON legal_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_legal_chunks_tsv ON legal_chunks USING gin (search_tsv);
CREATE INDEX IF NOT EXISTS idx_legal_chunks_domain ON legal_chunks (domain_tag);
CREATE INDEX IF NOT EXISTS idx_legal_chunks_cat_domain ON legal_chunks (category_domain);
CREATE INDEX IF NOT EXISTS idx_legal_docs_jurisdiction_status ON legal_documents (jurisdiction_code, amendment_status, review_status);
CREATE INDEX IF NOT EXISTS idx_directory_jurisdiction_cat ON service_directory (jurisdiction_code, category, is_emergency);

-- Seed extensible Domains A-J and base MVP jurisdictions
INSERT INTO knowledge_domains (code, name_en, name_hi, description_en) VALUES
    ('family_safety', 'Family & Personal Safety', 'परिवार और व्यक्तिगत सुरक्षा', 'Domestic violence, marriage, maintenance, child protection, elderly parent welfare'),
    ('police_criminal', 'Police & Criminal Justice', 'पुलिस और आपराधिक न्याय', 'FIR, Zero FIR, e-FIR, lost documents, theft, cybercrime, threats, missing persons'),
    ('schemes_benefits', 'Government Schemes & Benefits', 'सरकारी योजनाएं और लाभ', 'Pensions, ration cards, Aadhaar, scholarships, farmer & housing schemes'),
    ('employment_labour', 'Employment & Labour Rights', 'रोजगार और श्रम अधिकार', 'Unpaid salary, wrongful termination, minimum wage, EPFO, ESIC, POSH, e-Shram'),
    ('land_property', 'Land & Property', 'भूमि और संपत्ति', 'Land records (Khatauni), mutation, property disputes, rent & registration'),
    ('education', 'Education & Scholarships', 'शिक्षा और छात्रवृत्ति', 'School admission (RTE), scholarships, fee complaints, certificates, university grievances'),
    ('consumer_finance', 'Consumer & Financial Disputes', 'उपभोक्ता और वित्तीय समस्याएं', 'Defective products, refunds, banking, UPI fraud, insurance, loans, telecom'),
    ('public_services', 'Public Services & Administration', 'सरकारी सेवाएं और प्रशासन', 'RTI, public grievances, bribery complaints, certificates, electricity, municipal services'),
    ('health_welfare', 'Health & Social Welfare', 'स्वास्थ्य और सामाजिक कल्याण', 'Government healthcare, Ayushman Bharat PM-JAY, hospital complaints, UDID disability benefits'),
    ('general_other', 'Other Everyday Problems', 'अन्य दैनिक समस्याएं', 'Open-ended citizen queries evaluated with human-referral transparency'),
    ('pension', 'Pension & Social Security', 'पेंशन और सामाजिक सुरक्षा', 'Sub-domain alias for social/central pensions'),
    ('women_safety', 'Women Safety & Support', 'महिला सुरक्षा और सहायता', 'Sub-domain alias for women safety'),
    ('consumer', 'Consumer Redressal', 'उपभोक्ता शिकायत', 'Sub-domain alias for consumer disputes'),
    ('police', 'Police Reporting', 'पुलिस सूचना प्रक्रिया', 'Sub-domain alias for BNSS reporting'),
    ('rti', 'Right to Information', 'सूचना का अधिकार (RTI)', 'Sub-domain alias for RTI records'),
    ('legal_aid', 'Free Legal Aid', 'मुफ्त कानूनी सहायता', 'Sub-domain alias for NALSA/DLSA/Tele-Law'),
    ('grievance', 'Public Grievance', 'जन शिकायत निवारण', 'Sub-domain alias for CPGRAMS/Jan Sunwai')
ON CONFLICT (code) DO NOTHING;

INSERT INTO jurisdictions (code, level, name_en, name_hi, parent_code, mvp_verified) VALUES
    ('IN-CENTRAL', 'central', 'Central Government (All India)', 'केंद्र सरकार (संपूर्ण भारत)', NULL, TRUE),
    ('IN-UP', 'state', 'Uttar Pradesh', 'उत्तर प्रदेश', 'IN-CENTRAL', TRUE),
    ('IN-UP-LKO', 'district', 'Lucknow, Uttar Pradesh', 'लखनऊ, उत्तर प्रदेश', 'IN-UP', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Universal Knowledge Engine (v3): Universal Source Registry, Version History, Ingestion Jobs & Conflicts
CREATE TABLE IF NOT EXISTS universal_sources (
    source_id TEXT PRIMARY KEY,
    source_name TEXT NOT NULL,
    official_url TEXT NOT NULL,
    issuing_authority TEXT NOT NULL,
    government_level TEXT NOT NULL CHECK (government_level IN ('central', 'state', 'ut', 'district', 'local', 'court_tribunal')),
    jurisdiction_code TEXT NOT NULL,
    state TEXT,
    district TEXT,
    subjects TEXT[] NOT NULL DEFAULT '{}',
    doc_type TEXT NOT NULL,
    publication_date DATE,
    effective_date DATE,
    last_checked_at DATE NOT NULL,
    last_updated_at DATE NOT NULL,
    authority_level TEXT NOT NULL,
    verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'legal_reviewed', 'ingested_unverified', 'discovered_unverified', 'draft')),
    retrieval_status TEXT NOT NULL CHECK (retrieval_status IN ('active', 'historical_reference_only', 'paused', 'failed')),
    document_version TEXT NOT NULL,
    active_status TEXT NOT NULL CHECK (active_status IN ('active', 'amended', 'superseded', 'repealed')),
    superseded_by_id TEXT REFERENCES universal_sources(source_id),
    content_en TEXT NOT NULL,
    content_hi_plain TEXT NOT NULL DEFAULT '',
    passages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    content_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_versions (
    id BIGSERIAL PRIMARY KEY,
    source_id TEXT NOT NULL REFERENCES universal_sources(source_id) ON DELETE CASCADE,
    document_version TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    verification_status TEXT NOT NULL,
    archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingestion_jobs (
    job_id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    connector TEXT NOT NULL,
    status TEXT NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    finished_at TIMESTAMPTZ NOT NULL,
    error_summary TEXT
);

CREATE TABLE IF NOT EXISTS source_conflicts (
    conflict_id TEXT PRIMARY KEY,
    jurisdiction_code TEXT NOT NULL,
    subjects TEXT[] NOT NULL DEFAULT '{}',
    source_a TEXT NOT NULL,
    source_b TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'needs_review',
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_universal_sources_jurisdiction ON universal_sources (jurisdiction_code, active_status, verification_status);
CREATE INDEX IF NOT EXISTS idx_universal_sources_subjects ON universal_sources USING gin (subjects);

-- Part 2A: Knowledge Collection Pipeline Tables
CREATE TABLE IF NOT EXISTS collection_sources (
    source_id TEXT PRIMARY KEY,
    source_name TEXT NOT NULL,
    official_url TEXT NOT NULL,
    issuing_authority TEXT NOT NULL,
    government_level TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'IN',
    state TEXT,
    district TEXT,
    jurisdiction_code TEXT NOT NULL,
    department TEXT NOT NULL,
    subject TEXT NOT NULL,
    source_type TEXT NOT NULL,
    access_method TEXT NOT NULL,
    update_frequency TEXT NOT NULL,
    last_checked_at TIMESTAMPTZ,
    last_successful_sync_at TIMESTAMPTZ,
    reliability_class TEXT NOT NULL,
    document_stage TEXT NOT NULL,
    verification_status TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    terms_and_restrictions TEXT NOT NULL DEFAULT '',
    last_known_failure TEXT
);

CREATE TABLE IF NOT EXISTS collection_documents (
    document_id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL REFERENCES collection_sources(source_id) ON DELETE CASCADE,
    original_url TEXT NOT NULL,
    document_title TEXT NOT NULL,
    issuing_authority TEXT NOT NULL,
    document_type TEXT NOT NULL,
    publication_date DATE,
    effective_date DATE,
    expiry_date DATE,
    retrieved_at TIMESTAMPTZ NOT NULL,
    last_modified_at TIMESTAMPTZ,
    document_version INTEGER NOT NULL DEFAULT 1,
    content_hash TEXT NOT NULL,
    language TEXT NOT NULL,
    jurisdiction_code TEXT NOT NULL,
    subject_tags TEXT[] NOT NULL DEFAULT '{}',
    extraction_status TEXT NOT NULL,
    supersession_status TEXT NOT NULL DEFAULT 'current',
    verification_status TEXT NOT NULL DEFAULT 'awaiting_review',
    content_text TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS collection_document_versions (
    version_id TEXT PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES collection_documents(document_id) ON DELETE CASCADE,
    document_version INTEGER NOT NULL,
    content_hash TEXT NOT NULL,
    content_text TEXT NOT NULL,
    verification_status TEXT NOT NULL,
    archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collection_ingestion_jobs (
    job_id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    finished_at TIMESTAMPTZ NOT NULL,
    retrieved_count INTEGER NOT NULL DEFAULT 0,
    succeeded_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    error_info TEXT,
    status TEXT NOT NULL
);

-- Haq 2.0 Part 5A: Owner-Isolated Citizen Action Centre (metadata-only, no binary uploads)
CREATE TABLE IF NOT EXISTS citizen_cases (
    case_id TEXT PRIMARY KEY,
    owner_key TEXT NOT NULL,
    title TEXT NOT NULL,
    problem_summary TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'not_started',
    jurisdiction_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    action_plan_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    document_checklist_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    draft_references_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    retention_policy TEXT NOT NULL DEFAULT 'ephemeral_session_only',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_citizen_cases_owner ON citizen_cases(owner_key);

CREATE TABLE IF NOT EXISTS citizen_case_reminders (
    reminder_id TEXT PRIMARY KEY,
    case_id TEXT NOT NULL REFERENCES citizen_cases(case_id) ON DELETE CASCADE,
    reminder_type TEXT NOT NULL,
    title TEXT NOT NULL,
    due_date DATE NOT NULL,
    is_official_deadline BOOLEAN NOT NULL DEFAULT FALSE,
    source_id TEXT,
    delivery_channel TEXT NOT NULL DEFAULT 'in_app',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
