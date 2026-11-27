// Ingests curated legal-knowledge JSON datasets into PostgreSQL + pgvector (Supabase compatible).
// Auto-discovers all source packs under legal-knowledge/sources/*.json and registry files.
// Usage: DATABASE_URL=... [GEMINI_API_KEY=...] npm run ingest

import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { config, hasLiveGeminiKey } from '../src/config.js';
import { geminiAdapter } from '../src/ai/gemini.js';
import { getAllIndiaJurisdictions, getUniversalRegistryEntries } from '../src/knowledge/registry.js';

async function main() {
  if (!config.databaseUrl) {
    console.error('DATABASE_URL is not set. Set DATABASE_URL in .env to ingest into PostgreSQL + pgvector.');
    process.exit(1);
  }

  const pool = new pg.Pool({ connectionString: config.databaseUrl });
  const schemaPath = path.join(config.repoRoot, 'legal-knowledge', 'db', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');

  console.log('Applying PostgreSQL + pgvector schema...');
  await pool.query(schemaSql);

  const domainsPath = path.join(config.repoRoot, 'legal-knowledge', 'registry', 'domains.json');
  const domainsData = JSON.parse(fs.readFileSync(domainsPath, 'utf-8'));
  for (const d of domainsData.domains || []) {
    await pool.query(
      `INSERT INTO knowledge_domains (code, name_en, name_hi, description_en)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (code) DO UPDATE SET
         name_en = EXCLUDED.name_en,
         name_hi = EXCLUDED.name_hi,
         description_en = EXCLUDED.description_en`,
      [d.code, d.name_en, d.name_hi, d.description_en]
    );
  }

  const sourcesDir = path.join(config.repoRoot, 'legal-knowledge', 'sources');
  const files = fs.readdirSync(sourcesDir).filter((f) => f.endsWith('.json')).sort();
  const allSources = files.flatMap((f) => JSON.parse(fs.readFileSync(path.join(sourcesDir, f), 'utf-8')));

  for (const src of allSources) {
    const docId = `DOC-${src.id}`;
    await pool.query(
      `INSERT INTO legal_documents (
        id, title, doc_type, act_or_notification_no, issuing_authority,
        jurisdiction_code, publication_date, effective_date, amendment_status,
        official_url, source_version, last_verified_at, review_status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        amendment_status = EXCLUDED.amendment_status,
        official_url = EXCLUDED.official_url,
        last_verified_at = EXCLUDED.last_verified_at,
        review_status = EXCLUDED.review_status`,
      [
        docId,
        src.title,
        src.doc_type,
        src.act_or_notification_no || null,
        src.issuing_authority,
        src.jurisdiction_code,
        src.publication_date || null,
        src.effective_date || null,
        src.amendment_status,
        src.official_url,
        src.source_version,
        src.last_verified_at,
        src.review_status,
      ]
    );

    let embeddingLiteral = null;
    if (hasLiveGeminiKey()) {
      const embedInput = `${src.title} | ${src.section_ref} | ${src.content_en} | ${src.content_hi_plain} | ${src.colloquial_keywords}`;
      const vec = await geminiAdapter.embedText(embedInput, 'RETRIEVAL_DOCUMENT');
      if (vec) embeddingLiteral = `[${vec.join(',')}]`;
    }

    await pool.query(
      `INSERT INTO legal_chunks (
        id, document_id, section_ref, domain_tag, category_domain, content_en, content_hi_plain, colloquial_keywords, embedding
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::vector)
      ON CONFLICT (id) DO UPDATE SET
        category_domain = EXCLUDED.category_domain,
        content_en = EXCLUDED.content_en,
        content_hi_plain = EXCLUDED.content_hi_plain,
        colloquial_keywords = EXCLUDED.colloquial_keywords,
        embedding = COALESCE(EXCLUDED.embedding, legal_chunks.embedding)`,
      [
        src.id,
        docId,
        src.section_ref,
        src.domain_tag,
        src.category_domain || src.domain_tag,
        src.content_en,
        src.content_hi_plain,
        src.colloquial_keywords || '',
        embeddingLiteral,
      ]
    );
  }

  const directoryPath = path.join(config.repoRoot, 'legal-knowledge', 'directory', 'contacts.json');
  const contacts = JSON.parse(fs.readFileSync(directoryPath, 'utf-8'));

  for (const c of contacts) {
    await pool.query(
      `INSERT INTO service_directory (
        id, service_name_en, service_name_hi, description_en, description_hi,
        category, domains, level, phone_number, operating_hours,
        address_or_access, jurisdiction_code, is_emergency, official_source_url,
        source_name, last_verified_at, verification_status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      ON CONFLICT (id) DO UPDATE SET
        description_en = EXCLUDED.description_en,
        description_hi = EXCLUDED.description_hi,
        domains = EXCLUDED.domains,
        level = EXCLUDED.level,
        phone_number = EXCLUDED.phone_number,
        address_or_access = EXCLUDED.address_or_access,
        source_name = EXCLUDED.source_name,
        last_verified_at = EXCLUDED.last_verified_at,
        verification_status = EXCLUDED.verification_status`,
      [
        c.id,
        c.service_name_en,
        c.service_name_hi,
        c.description_en || '',
        c.description_hi || '',
        c.category,
        c.domains || [],
        c.level || 'national',
        c.phone_number,
        c.operating_hours,
        c.address_or_access,
        c.jurisdiction_code,
        c.is_emergency,
        c.official_source_url,
        c.source_name || '',
        c.last_verified_at,
        c.verification_status,
      ]
    );
  }

  console.log(`Ingested ${allSources.length} legal sources across ${files.length} files and ${contacts.length} directory records.`);

  const indiaJurisdictions = getAllIndiaJurisdictions().jurisdictions || [];
  for (const j of indiaJurisdictions) {
    await pool.query(
      `INSERT INTO jurisdictions (code, level, name_en, name_hi, parent_code, mvp_verified)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (code) DO UPDATE SET
         name_en = EXCLUDED.name_en,
         name_hi = EXCLUDED.name_hi,
         mvp_verified = EXCLUDED.mvp_verified`,
      [j.code, j.level, j.name_en, j.name_hi, j.code === 'IN-CENTRAL' ? null : 'IN-CENTRAL', Boolean(j.state_verified)]
    );
  }

  const universalEntries = getUniversalRegistryEntries({ includeHistorical: true, includeUnverified: true });
  for (const u of universalEntries) {
    await pool.query(
      `INSERT INTO universal_sources (
        source_id, source_name, official_url, issuing_authority, government_level,
        jurisdiction_code, state, district, subjects, doc_type,
        publication_date, effective_date, last_checked_at, last_updated_at,
        authority_level, verification_status, retrieval_status, document_version,
        active_status, superseded_by_id, content_en, content_hi_plain, passages_json, content_hash
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23::jsonb,$24)
      ON CONFLICT (source_id) DO UPDATE SET
        source_name = EXCLUDED.source_name,
        official_url = EXCLUDED.official_url,
        last_checked_at = EXCLUDED.last_checked_at,
        last_updated_at = EXCLUDED.last_updated_at,
        verification_status = EXCLUDED.verification_status,
        retrieval_status = EXCLUDED.retrieval_status,
        document_version = EXCLUDED.document_version,
        active_status = EXCLUDED.active_status,
        content_en = EXCLUDED.content_en,
        content_hi_plain = EXCLUDED.content_hi_plain,
        passages_json = EXCLUDED.passages_json,
        content_hash = EXCLUDED.content_hash`,
      [
        u.source_id,
        u.source_name,
        u.official_url,
        u.issuing_authority,
        u.government_level,
        u.jurisdiction_code,
        u.state,
        u.district,
        u.subjects,
        u.doc_type,
        u.publication_date,
        u.effective_date,
        u.last_checked_at,
        u.last_updated_at,
        u.authority_level,
        u.verification_status,
        u.retrieval_status,
        u.document_version,
        u.active_status,
        u.superseded_by_id,
        u.content_en,
        u.content_hi_plain,
        JSON.stringify(u.passages || []),
        u.content_hash,
      ]
    );
  }
  console.log(`Synced ${indiaJurisdictions.length} jurisdictions and ${universalEntries.length} universal registry entries.`);
  await pool.end();
}

main().catch((err) => {
  console.error('Ingestion failed:', err.message);
  process.exit(1);
});
