import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Eye,
  FileText,
  History,
  Search,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  Modal,
  Select,
  StatusBadge,
} from '../components/ui';
import { INDIA_JURISDICTIONS } from '../data/jurisdictions';
import {
  formatCodeLabel,
  formatTimestamp,
  getSupersessionBadgeMeta,
  getVerificationBadgeMeta,
} from './formatters';
import type { CollectionDocument, CollectionSource, DocumentVersion } from './types';

interface Props {
  documents: CollectionDocument[];
  sources: CollectionSource[];
  onLoadDocumentVersions: (documentId: string) => Promise<DocumentVersion[]>;
}

const PAGE_SIZE = 10;
const JURISDICTION_MAP = new Map(INDIA_JURISDICTIONS.map((j) => [j.code, j]));

export function DocumentsSection({ documents, sources, onLoadDocumentVersions }: Props) {
  const sourceMap = useMemo(() => new Map(sources.map((s) => [s.source_id, s])), [sources]);

  const [search, setSearch] = useState('');
  const [centralOnly, setCentralOnly] = useState(false);
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [docTypeFilter, setDocTypeFilter] = useState('all');
  const [processingFilter, setProcessingFilter] = useState('all');
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [detailDoc, setDetailDoc] = useState<CollectionDocument | null>(null);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);

  const filterOptions = useMemo(() => {
    const states = new Set<string>();
    const districts = new Set<string>();
    const departments = new Set<string>();
    const subjects = new Set<string>();
    const docTypes = new Set<string>();
    const processingStatuses = new Set<string>();

    for (const d of documents) {
      const src = sourceMap.get(d.source_id);
      const jur = JURISDICTION_MAP.get(d.jurisdiction_code);
      if (src?.state) states.add(src.state);
      else if (jur && jur.level !== 'central') states.add(jur.name_en);
      if (src?.district) districts.add(src.district);
      if (src?.department) departments.add(src.department);
      for (const tag of d.subject_tags || []) subjects.add(tag);
      if (d.document_type) docTypes.add(d.document_type);
      if (d.extraction_status) processingStatuses.add(d.extraction_status);
    }

    return {
      states: Array.from(states).sort(),
      districts: Array.from(districts).sort(),
      departments: Array.from(departments).sort(),
      subjects: Array.from(subjects).sort(),
      docTypes: Array.from(docTypes).sort(),
      processingStatuses: Array.from(processingStatuses).sort(),
    };
  }, [documents, sourceMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      const src = sourceMap.get(d.source_id);
      const jur = JURISDICTION_MAP.get(d.jurisdiction_code);
      const docState = src?.state || (jur && jur.level !== 'central' ? jur.name_en : '');
      const docDistrict = src?.district || '';
      const docDepartment = src?.department || '';

      if (centralOnly && d.jurisdiction_code !== 'IN-CENTRAL') return false;
      if (stateFilter !== 'all' && docState !== stateFilter) return false;
      if (districtFilter !== 'all' && docDistrict !== districtFilter) return false;
      if (departmentFilter !== 'all' && docDepartment !== departmentFilter) return false;
      if (subjectFilter !== 'all' && !(d.subject_tags || []).includes(subjectFilter)) return false;
      if (docTypeFilter !== 'all' && d.document_type !== docTypeFilter) return false;
      if (processingFilter !== 'all' && d.extraction_status !== processingFilter) return false;
      if (verificationFilter !== 'all' && d.verification_status !== verificationFilter) return false;
      if (!q) return true;

      return [
        d.document_id,
        d.document_title,
        d.issuing_authority,
        d.jurisdiction_code,
        d.source_id,
        src?.source_name || '',
        d.content_text,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [
    documents,
    sourceMap,
    search,
    centralOnly,
    stateFilter,
    districtFilter,
    departmentFilter,
    subjectFilter,
    docTypeFilter,
    processingFilter,
    verificationFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  async function openDocumentDetail(doc: CollectionDocument) {
    setDetailDoc(doc);
    setVersions([]);
    setVersionsError(null);
    setVersionsLoading(true);
    try {
      const hist = await onLoadDocumentVersions(doc.document_id);
      setVersions(hist);
    } catch (err) {
      setVersionsError(
        err instanceof Error ? err.message : 'Failed to load historical document versions.'
      );
    } finally {
      setVersionsLoading(false);
    }
  }

  function resetAllFilters() {
    setSearch('');
    setCentralOnly(false);
    setStateFilter('all');
    setDistrictFilter('all');
    setDepartmentFilter('all');
    setSubjectFilter('all');
    setDocTypeFilter('all');
    setProcessingFilter('all');
    setVerificationFilter('all');
    setPage(1);
  }

  const detailSource = detailDoc ? sourceMap.get(detailDoc.source_id) : undefined;
  const detailWarnings = [
    ...(detailDoc?.quality_report?.issues || []),
    ...(detailDoc?.quality_report?.warnings || []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--haq-ink)]">Document Library</h2>
          <p className="text-sm text-[var(--haq-ink-muted)]">
            Search ingested documents, inspect extraction output separately from original sources, and examine preserved historical versions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={centralOnly ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => {
              setCentralOnly((v) => !v);
              setPage(1);
            }}
          >
            {centralOnly ? 'Central Govt Only: ON' : 'Central Government'}
          </Button>
        </div>
      </div>

      <Card padding="sm" className="space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label htmlFor="admin-doc-search" className="sr-only">
              Search documents
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--haq-ink-subtle)]"
                aria-hidden="true"
              />
              <Input
                id="admin-doc-search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title, ID, authority, source, or extracted text..."
                className="pl-9"
              />
            </div>
          </div>
          <Select
            aria-label="Filter by state"
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All States</option>
            {filterOptions.states.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by district"
            value={districtFilter}
            onChange={(e) => {
              setDistrictFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Districts</option>
            {filterOptions.districts.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Departments</option>
            {filterOptions.departments.map((dep) => (
              <option key={dep} value={dep}>
                {dep}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Subjects</option>
            {filterOptions.subjects.map((sub) => (
              <option key={sub} value={sub}>
                {formatCodeLabel(sub)}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by document type"
            value={docTypeFilter}
            onChange={(e) => {
              setDocTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Document Types</option>
            {filterOptions.docTypes.map((dt) => (
              <option key={dt} value={dt}>
                {formatCodeLabel(dt)}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by processing status"
            value={processingFilter}
            onChange={(e) => {
              setProcessingFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Processing Statuses</option>
            {filterOptions.processingStatuses.map((ps) => (
              <option key={ps} value={ps}>
                {formatCodeLabel(ps)}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by verification status"
            value={verificationFilter}
            onChange={(e) => {
              setVerificationFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Verification</option>
            <option value="awaiting_review">Awaiting Review</option>
            <option value="reviewed">Reviewed</option>
            <option value="official_source_confirmed">Official Confirmed</option>
          </Select>
        </div>
      </Card>

      {documents.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No documents ingested yet"
          description="Trigger a permitted manual sync in Sources or run due monitoring to populate the document library from registered official feeds."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching documents"
          description="No documents match your active search and filter combination."
          action={
            <Button variant="secondary" onClick={resetAllFilters}>
              Reset All Filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <Card padding="none" className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead className="border-b border-[var(--haq-border)] bg-[var(--haq-surface-muted)] text-xs text-[var(--haq-ink-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-bold">Document Title</th>
                    <th className="px-3 py-3 font-bold">Source & Authority</th>
                    <th className="px-3 py-3 font-bold">Type & Pub Date</th>
                    <th className="px-3 py-3 font-bold">Jurisdiction</th>
                    <th className="px-3 py-3 font-bold">Processing & Version</th>
                    <th className="px-3 py-3 font-bold">Verification</th>
                    <th className="px-4 py-3 font-bold text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--haq-border)]">
                  {pageItems.map((doc) => {
                    const src = sourceMap.get(doc.source_id);
                    const verBadge = getVerificationBadgeMeta(doc.verification_status);
                    const supBadge = getSupersessionBadgeMeta(doc.supersession_status);
                    return (
                      <tr key={doc.document_id} className="align-top hover:bg-[var(--haq-bg)]/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-[var(--haq-ink)]">
                            {doc.document_title}
                          </div>
                          <div className="text-xs text-[var(--haq-ink-subtle)]">
                            {doc.document_id}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="font-semibold text-[var(--haq-ink)]">
                            {src?.source_name || doc.source_id}
                          </div>
                          <div className="text-[var(--haq-ink-muted)]">{doc.issuing_authority}</div>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="font-semibold">{formatCodeLabel(doc.document_type)}</div>
                          <div className="text-[var(--haq-ink-muted)]">
                            Pub: {doc.publication_date || 'Not stated'}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold">
                          {doc.jurisdiction_code}
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="flex flex-wrap items-center gap-1">
                            <StatusBadge tone="info" label={`v${doc.document_version}`} />
                            <StatusBadge tone={supBadge.tone} label={supBadge.label} />
                          </div>
                          <div className="mt-1 text-[var(--haq-ink-muted)]">
                            {formatCodeLabel(doc.extraction_status)} ({formatCodeLabel(doc.lifecycle_status)})
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge tone={verBadge.tone} label={verBadge.label} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                            onClick={() => openDocumentDetail(doc)}
                          >
                            Inspect
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          </div>

          <div className="space-y-3 md:hidden">
            {pageItems.map((doc) => {
              const verBadge = getVerificationBadgeMeta(doc.verification_status);
              return (
                <Card key={doc.document_id} className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[var(--haq-ink)]">
                        {doc.document_title}
                      </h3>
                      <p className="text-xs text-[var(--haq-ink-subtle)]">
                        {doc.document_id} · {doc.jurisdiction_code} · v{doc.document_version}
                      </p>
                    </div>
                    <StatusBadge tone={verBadge.tone} label={verBadge.label} />
                  </div>
                  <p className="text-xs text-[var(--haq-ink-muted)]">
                    {doc.issuing_authority} · {formatCodeLabel(doc.document_type)} ·{' '}
                    {formatCodeLabel(doc.extraction_status)}
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Eye className="h-3.5 w-3.5" />}
                    onClick={() => openDocumentDetail(doc)}
                  >
                    Inspect Document & Versions
                  </Button>
                </Card>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--haq-ink-muted)]">
            <span>
              Showing {pageItems.length} of {filtered.length} document(s) (page {safePage} of{' '}
              {totalPages})
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Document Details & Historical Versions Modal (Section G) */}
      <Modal
        open={Boolean(detailDoc)}
        onClose={() => setDetailDoc(null)}
        title={detailDoc ? detailDoc.document_title : 'Document Details'}
        subtitle={
          detailDoc
            ? `${detailDoc.document_id} · Current Version v${detailDoc.document_version} · ${detailDoc.jurisdiction_code}`
            : ''
        }
        closeLabel="Close document details"
        size="xl"
        footer={
          <Button variant="secondary" onClick={() => setDetailDoc(null)}>
            Close
          </Button>
        }
      >
        {detailDoc ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="info" label={`Version v${detailDoc.document_version}`} />
              <StatusBadge
                tone={getVerificationBadgeMeta(detailDoc.verification_status).tone}
                label={getVerificationBadgeMeta(detailDoc.verification_status).label}
              />
              <StatusBadge
                tone={getSupersessionBadgeMeta(detailDoc.supersession_status).tone}
                label={getSupersessionBadgeMeta(detailDoc.supersession_status).label}
              />
            </div>

            {detailWarnings.length > 0 ? (
              <AlertBanner
                tone="warn"
                title="Processing & Quality Warnings"
                icon={<AlertTriangle className="h-4 w-4" />}
              >
                <ul className="list-disc pl-4 text-xs">
                  {detailWarnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </AlertBanner>
            ) : null}

            {/* Original Official Source Card (Explicitly Distinguished from Extracted Text) */}
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-info-border)] bg-[var(--haq-info-surface)] p-4">
              <h3 className="text-sm font-bold text-[var(--haq-info-surface-ink)]">
                Original Official Source Reference (Authoritative Provenance)
              </h3>
              <dl className="mt-2 grid gap-2 text-xs text-[var(--haq-info-surface-ink)] sm:grid-cols-2">
                <div>
                  <dt className="font-semibold">Original URL</dt>
                  <dd className="break-all">
                    <a
                      href={detailDoc.original_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold underline"
                    >
                      {detailDoc.original_url}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Registered Source</dt>
                  <dd>
                    {detailSource?.source_name || detailDoc.source_id} ({detailDoc.issuing_authority})
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Publication / Effective Date</dt>
                  <dd>
                    {detailDoc.publication_date || 'Not specified'} /{' '}
                    {detailDoc.effective_date || 'Not specified'}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Retrieved At & Content Hash</dt>
                  <dd>
                    {formatTimestamp(detailDoc.retrieved_at)} ·{' '}
                    <code className="text-[11px]">{detailDoc.content_hash.slice(0, 16)}…</code>
                  </dd>
                </div>
              </dl>
            </div>

            {/* Machine-Extracted Text */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--haq-ink)]">
                  Extracted Text (Machine-Parsed Output — Not the Original Official Copy)
                </h3>
                <span className="text-xs text-[var(--haq-ink-subtle)]">
                  Status: {formatCodeLabel(detailDoc.extraction_status)}
                </span>
              </div>
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-3 font-[family-name:var(--haq-font-mono)] text-xs leading-relaxed text-[var(--haq-ink)]">
                {detailDoc.content_text || '(No text extracted)'}
              </pre>
            </div>

            {/* Preserved Historical Versions */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[var(--haq-admin-teal)]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[var(--haq-ink)]">
                  Historical Document Versions
                </h3>
              </div>

              {versionsLoading ? (
                <LoadingSkeleton label="Loading preserved historical versions..." lines={2} />
              ) : versionsError ? (
                <ErrorState
                  title="Could not load version history"
                  message={versionsError}
                  onRetry={() => openDocumentDetail(detailDoc)}
                />
              ) : versions.length === 0 ? (
                <p className="text-xs text-[var(--haq-ink-muted)]">
                  No prior archived versions yet. This is v{detailDoc.document_version}; when content changes on re-ingestion, earlier versions are preserved here automatically.
                </p>
              ) : (
                <div className="space-y-2">
                  {versions.map((ver) => (
                    <details
                      key={ver.version_id}
                      className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface)] p-3"
                    >
                      <summary className="cursor-pointer text-xs font-bold text-[var(--haq-ink)]">
                        v{ver.document_version} ({ver.version_id}) — Archived{' '}
                        {formatTimestamp(ver.archived_at)} · Status:{' '}
                        {formatCodeLabel(ver.supersession_status)}
                      </summary>
                      <div className="mt-2 space-y-1.5 text-xs text-[var(--haq-ink-muted)]">
                        <div>
                          Hash: <code>{ver.content_hash}</code> · Retrieved:{' '}
                          {formatTimestamp(ver.retrieved_at)}
                        </div>
                        <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded bg-[var(--haq-bg)] p-2 font-[family-name:var(--haq-font-mono)] text-xs text-[var(--haq-ink)]">
                          {ver.content_text}
                        </pre>
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
