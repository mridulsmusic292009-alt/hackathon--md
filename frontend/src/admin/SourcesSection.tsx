import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Edit3,
  ExternalLink,
  Eye,
  Plus,
  Power,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  Modal,
  Select,
  StatusBadge,
} from '../components/ui';
import { INDIA_JURISDICTIONS } from '../data/jurisdictions';
import { formatCodeLabel, formatTimestamp, getJobBadgeMeta, getVerificationBadgeMeta } from './formatters';
import type {
  AccessMethod,
  CollectionDocument,
  CollectionSource,
  CollectionSourcePayload,
  DocumentStage,
  GovernmentLevel,
  IngestOutcome,
  IngestionJob,
  SourceChangeEntry,
  SourceReliabilityClass,
  SourceType,
  SourceVerificationStatus,
  UpdateFrequency,
} from './types';

interface Props {
  sources: CollectionSource[];
  documents: CollectionDocument[];
  jobs: IngestionJob[];
  recentChanges: SourceChangeEntry[];
  onSaveSource: (payload: CollectionSourcePayload) => Promise<CollectionSource>;
  onIngestSource: (sourceId: string) => Promise<IngestOutcome>;
}

const PAGE_SIZE = 10;

const GOVERNMENT_LEVELS: GovernmentLevel[] = [
  'central',
  'state',
  'ut',
  'district',
  'municipal',
  'panchayat',
  'court_tribunal',
  'public_authority',
];

const SOURCE_TYPES: SourceType[] = [
  'official_website',
  'official_api',
  'document_repository',
  'gazette',
  'pdf_document',
  'structured_dataset',
  'circular_repository',
  'public_service_portal',
];

const ACCESS_METHODS: AccessMethod[] = [
  'html_page',
  'rest_api',
  'pdf_download',
  'structured_feed',
  'dataset_import',
  'manual_upload',
];

const UPDATE_FREQUENCIES: UpdateFrequency[] = ['hourly', 'daily', 'weekly', 'monthly', 'manual'];

const RELIABILITY_CLASSES: SourceReliabilityClass[] = [
  'primary_official_legal',
  'official_government_explanatory',
  'official_service_procedural',
  'authoritative_institutional',
  'secondary_explanatory',
  'unverified_or_unsupported',
];

const DOCUMENT_STAGES: DocumentStage[] = [
  'enacted_final',
  'draft_or_proposed',
  'operational_guideline',
  'announcement_only',
  'historical_superseded',
];

const VERIFICATION_STATUSES: SourceVerificationStatus[] = [
  'official_source_confirmed',
  'awaiting_review',
  'reviewed',
  'unverified',
];

function createEmptyFormState(): CollectionSourcePayload {
  return {
    source_id: '',
    source_name: '',
    official_url: 'https://',
    issuing_authority: '',
    government_level: 'central',
    country: 'IN',
    state: null,
    district: null,
    jurisdiction_code: 'IN-CENTRAL',
    department: '',
    subject: '',
    source_type: 'official_website',
    access_method: 'html_page',
    update_frequency: 'weekly',
    reliability_class: 'official_government_explanatory',
    document_stage: 'operational_guideline',
    verification_status: 'awaiting_review',
    active: true,
    terms_and_restrictions: 'Respect robots.txt, rate limits, and official terms of use.',
    format_hint: 'html',
  };
}

export function SourcesSection({
  sources,
  documents,
  jobs,
  recentChanges,
  onSaveSource,
  onIngestSource,
}: Props) {
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [activeFilter, setActiveFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<CollectionSource | null>(null);
  const [form, setForm] = useState<CollectionSourcePayload>(createEmptyFormState);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [detailSource, setDetailSource] = useState<CollectionSource | null>(null);
  const [toggleTarget, setToggleTarget] = useState<CollectionSource | null>(null);
  const [toggling, setToggling] = useState(false);

  const [syncTarget, setSyncTarget] = useState<CollectionSource | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    tone: 'safe' | 'warn' | 'danger';
    title: string;
    message: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sources.filter((s) => {
      if (levelFilter !== 'all' && s.government_level !== levelFilter) return false;
      if (verificationFilter !== 'all' && s.verification_status !== verificationFilter) return false;
      if (activeFilter === 'active' && !s.active) return false;
      if (activeFilter === 'inactive' && s.active) return false;
      if (!q) return true;
      return [
        s.source_id,
        s.source_name,
        s.official_url,
        s.issuing_authority,
        s.department,
        s.subject,
        s.state || '',
        s.district || '',
        s.jurisdiction_code,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [sources, search, levelFilter, verificationFilter, activeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function openAddModal() {
    setEditingSource(null);
    setForm(createEmptyFormState());
    setFormError(null);
    setFormOpen(true);
  }

  function openEditModal(src: CollectionSource) {
    setEditingSource(src);
    setForm({
      source_id: src.source_id,
      source_name: src.source_name,
      official_url: src.official_url,
      issuing_authority: src.issuing_authority,
      government_level: src.government_level,
      country: src.country || 'IN',
      state: src.state,
      district: src.district,
      jurisdiction_code: src.jurisdiction_code,
      department: src.department,
      subject: src.subject,
      source_type: src.source_type,
      access_method: src.access_method,
      update_frequency: src.update_frequency,
      last_checked_at: src.last_checked_at,
      last_successful_sync_at: src.last_successful_sync_at,
      reliability_class: src.reliability_class,
      document_stage: src.document_stage,
      verification_status: src.verification_status,
      active: src.active,
      terms_and_restrictions: src.terms_and_restrictions,
      last_known_failure: src.last_known_failure,
      format_hint: src.format_hint || 'html',
    });
    setFormError(null);
    setFormOpen(true);
  }

  function handleJurisdictionSelect(code: string) {
    const match = INDIA_JURISDICTIONS.find((j) => j.code === code);
    setForm((prev) => ({
      ...prev,
      jurisdiction_code: code,
      state: code === 'IN-CENTRAL' ? null : match?.name_en || prev.state,
      government_level:
        code === 'IN-CENTRAL'
          ? 'central'
          : match?.level === 'ut'
            ? 'ut'
            : match?.level === 'state'
              ? 'state'
              : prev.government_level,
    }));
  }

  async function handleSubmitSource(e: React.FormEvent) {
    e.preventDefault();
    if (form.source_id.trim().length < 3 || form.source_name.trim().length < 3) {
      setFormError('Source ID and Source Name must each be at least 3 characters.');
      return;
    }
    if (!form.official_url.trim().startsWith('http')) {
      setFormError('Official URL must be a valid URL starting with https://.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const saved = await onSaveSource({
        ...form,
        source_id: form.source_id.trim(),
        source_name: form.source_name.trim(),
        official_url: form.official_url.trim(),
        issuing_authority: form.issuing_authority.trim(),
        department: form.department.trim() || form.issuing_authority.trim(),
        subject: form.subject.trim(),
        state: form.state?.trim() ? form.state.trim() : null,
        district: form.district?.trim() ? form.district.trim() : null,
      });
      setFormOpen(false);
      setActionFeedback({
        tone: 'safe',
        title: editingSource ? 'Source Metadata Updated' : 'Source Registered',
        message: `${saved.source_name} (${saved.source_id}) saved in the collection registry.`,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save source metadata.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmToggleActive() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const nextActive = !toggleTarget.active;
      const saved = await onSaveSource({
        ...toggleTarget,
        active: nextActive,
      });
      setActionFeedback({
        tone: 'safe',
        title: nextActive ? 'Source Activated' : 'Source Deactivated',
        message: `${saved.source_name} (${saved.source_id}) is now ${nextActive ? 'active' : 'inactive'}.`,
      });
      if (detailSource?.source_id === saved.source_id) {
        setDetailSource(saved);
      }
      setToggleTarget(null);
    } catch (err) {
      setActionFeedback({
        tone: 'danger',
        title: 'Status Update Failed',
        message: err instanceof Error ? err.message : 'Could not update source active status.',
      });
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  }

  async function handleConfirmManualSync() {
    if (!syncTarget) return;
    setSyncing(true);
    try {
      const outcome = await onIngestSource(syncTarget.source_id);
      if (outcome.ok) {
        setActionFeedback({
          tone: 'safe',
          title: `Manual Sync Completed (${outcome.action || outcome.job.status})`,
          message: `Job ${outcome.job.job_id}: ${outcome.job.succeeded_count} succeeded, ${outcome.job.duplicate_count || 0} duplicate skipped.`,
        });
      } else {
        setActionFeedback({
          tone: 'danger',
          title: 'Manual Sync Failed',
          message: `Job ${outcome.job.job_id} recorded failure: ${outcome.error || outcome.job.error_info || 'Unknown error'}.`,
        });
      }
      setSyncTarget(null);
    } catch (err) {
      setActionFeedback({
        tone: 'danger',
        title: 'Manual Sync Request Failed',
        message: err instanceof Error ? err.message : 'Could not trigger source synchronization.',
      });
      setSyncTarget(null);
    } finally {
      setSyncing(false);
    }
  }

  const detailDocs = detailSource
    ? documents.filter((d) => d.source_id === detailSource.source_id)
    : [];
  const detailJobs = detailSource
    ? jobs.filter((j) => j.source_id === detailSource.source_id)
    : [];
  const detailChanges = detailSource
    ? recentChanges.filter((c) => c.source_id === detailSource.source_id)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--haq-ink)]">Source Registry</h2>
          <p className="text-sm text-[var(--haq-ink-muted)]">
            Manage registered official websites, gazettes, portals, update schedules, and verification status.
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={openAddModal}
        >
          Add Source
        </Button>
      </div>

      {actionFeedback ? (
        <AlertBanner
          tone={actionFeedback.tone}
          title={actionFeedback.title}
          onDismiss={() => setActionFeedback(null)}
          dismissLabel="Dismiss"
        >
          {actionFeedback.message}
        </AlertBanner>
      ) : null}

      <Card padding="sm" className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
        <div className="md:col-span-2">
          <label htmlFor="admin-source-search" className="sr-only">
            Search sources
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--haq-ink-subtle)]"
              aria-hidden="true"
            />
            <Input
              id="admin-source-search"
              placeholder="Search name, ID, URL, department, subject, or state..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
        </div>
        <div>
          <label htmlFor="admin-source-level-filter" className="sr-only">
            Filter by government level
          </label>
          <Select
            id="admin-source-level-filter"
            value={levelFilter}
            onChange={(e) => {
              setLevelFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Government Levels</option>
            {GOVERNMENT_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {formatCodeLabel(lvl)}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Select
            aria-label="Filter by verification status"
            value={verificationFilter}
            onChange={(e) => {
              setVerificationFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Verification</option>
            {VERIFICATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {getVerificationBadgeMeta(st).label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Select
            aria-label="Filter by active status"
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching sources found"
          description="Try clearing search or filter criteria, or add a new approved official source."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setLevelFilter('all');
                setVerificationFilter('all');
                setActiveFilter('all');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden lg:block">
            <Card padding="none" className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-[var(--haq-border)] bg-[var(--haq-surface-muted)] text-xs text-[var(--haq-ink-muted)]">
                  <tr>
                    <th className="px-3 py-3 font-bold">Source & URL</th>
                    <th className="px-3 py-3 font-bold">Authority & Jurisdiction</th>
                    <th className="px-3 py-3 font-bold">Type & Schedule</th>
                    <th className="px-3 py-3 font-bold">Status</th>
                    <th className="px-3 py-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--haq-border)]">
                  {pageItems.map((src) => {
                    const verBadge = getVerificationBadgeMeta(src.verification_status);
                    return (
                      <tr key={src.source_id} className="align-top hover:bg-[var(--haq-bg)]/70">
                        <td className="max-w-[260px] px-3 py-3">
                          <div className="font-bold text-[var(--haq-ink)]">{src.source_name}</div>
                          <div className="text-xs text-[var(--haq-ink-subtle)]">{src.source_id}</div>
                          <a
                            href={src.official_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex max-w-full items-center gap-1 break-all text-xs font-semibold text-[var(--haq-admin-teal)] hover:underline"
                          >
                            {src.official_url}
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        </td>
                        <td className="max-w-[220px] px-3 py-3 text-xs">
                          <div className="font-semibold text-[var(--haq-ink)]">
                            {src.issuing_authority}
                          </div>
                          <div className="text-[var(--haq-ink-muted)]">{src.department}</div>
                          <div className="mt-1 font-medium text-[var(--haq-ink-subtle)]">
                            {formatCodeLabel(src.government_level)} ·{' '}
                            {[src.district, src.state, src.jurisdiction_code]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="font-semibold text-[var(--haq-ink)]">
                            {formatCodeLabel(src.source_type)} · {formatCodeLabel(src.subject)}
                          </div>
                          <div className="text-[var(--haq-ink-muted)]">
                            {formatCodeLabel(src.update_frequency)} · Checked:{' '}
                            {formatTimestamp(src.last_checked_at)}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col items-start gap-1.5">
                            <StatusBadge tone={verBadge.tone} label={verBadge.label} />
                            <StatusBadge
                              tone={src.active ? 'safe' : 'danger'}
                              label={src.active ? 'Active' : 'Inactive'}
                            />
                            {src.last_known_failure ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--haq-danger)]">
                                <AlertCircle className="h-3 w-3 shrink-0" />
                                Error recorded
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="inline-grid grid-cols-2 gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<Eye className="h-3.5 w-3.5" />}
                              onClick={() => setDetailSource(src)}
                            >
                              Details
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                              onClick={() => openEditModal(src)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                              onClick={() => setSyncTarget(src)}
                              disabled={!src.active}
                            >
                              Sync
                            </Button>
                            <Button
                              variant={src.active ? 'danger' : 'safe'}
                              size="sm"
                              leftIcon={<Power className="h-3.5 w-3.5" />}
                              onClick={() => setToggleTarget(src)}
                            >
                              {src.active ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {pageItems.map((src) => {
              const verBadge = getVerificationBadgeMeta(src.verification_status);
              return (
                <Card key={src.source_id} className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[var(--haq-ink)]">
                        {src.source_name}
                      </h3>
                      <p className="text-xs text-[var(--haq-ink-subtle)]">{src.source_id}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge tone={verBadge.tone} label={verBadge.label} />
                      <StatusBadge
                        tone={src.active ? 'safe' : 'danger'}
                        label={src.active ? 'Active' : 'Inactive'}
                      />
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-[var(--haq-ink-muted)]">Authority</dt>
                      <dd className="font-semibold text-[var(--haq-ink)]">{src.issuing_authority}</dd>
                    </div>
                    <div>
                      <dt className="text-[var(--haq-ink-muted)]">Jurisdiction</dt>
                      <dd className="font-semibold text-[var(--haq-ink)]">
                        {formatCodeLabel(src.government_level)} · {src.state || src.jurisdiction_code}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--haq-ink-muted)]">Type / Subject</dt>
                      <dd className="font-semibold text-[var(--haq-ink)]">
                        {formatCodeLabel(src.source_type)} · {formatCodeLabel(src.subject)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--haq-ink-muted)]">Frequency / Checked</dt>
                      <dd className="font-semibold text-[var(--haq-ink)]">
                        {formatCodeLabel(src.update_frequency)} · {formatTimestamp(src.last_checked_at)}
                      </dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button variant="secondary" size="sm" onClick={() => setDetailSource(src)}>
                      Details
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => openEditModal(src)}>
                      Edit
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setSyncTarget(src)}
                      disabled={!src.active}
                    >
                      Sync
                    </Button>
                    <Button
                      variant={src.active ? 'danger' : 'safe'}
                      size="sm"
                      onClick={() => setToggleTarget(src)}
                    >
                      {src.active ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--haq-ink-muted)]">
            <span>
              Showing {pageItems.length} of {filtered.length} source(s) (page {safePage} of{' '}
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

      {/* Add / Edit Source Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingSource ? `Edit Source: ${editingSource.source_id}` : 'Register Official Source'}
        subtitle="Only HTTPS official government or statutory URLs passing SSRF validation are permitted."
        closeLabel="Close source form"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="admin-source-form" variant="primary" loading={saving}>
              {editingSource ? 'Save Changes' : 'Register Source'}
            </Button>
          </>
        }
      >
        <form id="admin-source-form" onSubmit={handleSubmitSource} className="space-y-4">
          {formError ? (
            <AlertBanner tone="danger" title="Validation Error">
              {formError}
            </AlertBanner>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="src-id" label="Source ID" required requiredText="Unique">
              {(props) => (
                <Input
                  {...props}
                  value={form.source_id}
                  disabled={Boolean(editingSource)}
                  onChange={(e) => setForm({ ...form, source_id: e.target.value })}
                  placeholder="e.g. COL-CENTRAL-INDIACODE"
                />
              )}
            </FormField>
            <FormField id="src-name" label="Source Name" required requiredText="Required">
              {(props) => (
                <Input
                  {...props}
                  value={form.source_name}
                  onChange={(e) => setForm({ ...form, source_name: e.target.value })}
                  placeholder="Official portal or statute repository name"
                />
              )}
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="src-url" label="Official URL" required requiredText="HTTPS">
              {(props) => (
                <Input
                  {...props}
                  type="url"
                  value={form.official_url}
                  onChange={(e) => setForm({ ...form, official_url: e.target.value })}
                  placeholder="https://example.gov.in/..."
                />
              )}
            </FormField>
            <FormField id="src-authority" label="Issuing Authority" required requiredText="Required">
              {(props) => (
                <Input
                  {...props}
                  value={form.issuing_authority}
                  onChange={(e) => setForm({ ...form, issuing_authority: e.target.value })}
                  placeholder="Ministry / Department / Authority"
                />
              )}
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="src-jurisdiction" label="Jurisdiction Code" required>
              {(props) => (
                <Select
                  {...props}
                  value={form.jurisdiction_code}
                  onChange={(e) => handleJurisdictionSelect(e.target.value)}
                >
                  {INDIA_JURISDICTIONS.map((j) => (
                    <option key={j.code} value={j.code}>
                      {j.code} — {j.name_en}
                    </option>
                  ))}
                  <option value="IN-UP-LKO">IN-UP-LKO — Lucknow District</option>
                </Select>
              )}
            </FormField>
            <FormField id="src-level" label="Government Level">
              {(props) => (
                <Select
                  {...props}
                  value={form.government_level}
                  onChange={(e) =>
                    setForm({ ...form, government_level: e.target.value as GovernmentLevel })
                  }
                >
                  {GOVERNMENT_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {formatCodeLabel(lvl)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField id="src-district" label="District (Optional)">
              {(props) => (
                <Input
                  {...props}
                  value={form.district || ''}
                  onChange={(e) => setForm({ ...form, district: e.target.value || null })}
                  placeholder="e.g. Lucknow"
                />
              )}
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="src-dept" label="Department" required>
              {(props) => (
                <Input
                  {...props}
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="Responsible department"
                />
              )}
            </FormField>
            <FormField id="src-subject" label="Subject" required>
              {(props) => (
                <Input
                  {...props}
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="e.g. public_services, labour, pensions"
                />
              )}
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="src-type" label="Source Type">
              {(props) => (
                <Select
                  {...props}
                  value={form.source_type}
                  onChange={(e) => setForm({ ...form, source_type: e.target.value as SourceType })}
                >
                  {SOURCE_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {formatCodeLabel(st)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField id="src-access" label="Access Method">
              {(props) => (
                <Select
                  {...props}
                  value={form.access_method}
                  onChange={(e) =>
                    setForm({ ...form, access_method: e.target.value as AccessMethod })
                  }
                >
                  {ACCESS_METHODS.map((am) => (
                    <option key={am} value={am}>
                      {formatCodeLabel(am)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField id="src-freq" label="Update Frequency">
              {(props) => (
                <Select
                  {...props}
                  value={form.update_frequency}
                  onChange={(e) =>
                    setForm({ ...form, update_frequency: e.target.value as UpdateFrequency })
                  }
                >
                  {UPDATE_FREQUENCIES.map((uf) => (
                    <option key={uf} value={uf}>
                      {formatCodeLabel(uf)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="src-reliability" label="Reliability Class">
              {(props) => (
                <Select
                  {...props}
                  value={form.reliability_class}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      reliability_class: e.target.value as SourceReliabilityClass,
                    })
                  }
                >
                  {RELIABILITY_CLASSES.map((rc) => (
                    <option key={rc} value={rc}>
                      {formatCodeLabel(rc)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField id="src-stage" label="Document Stage">
              {(props) => (
                <Select
                  {...props}
                  value={form.document_stage}
                  onChange={(e) =>
                    setForm({ ...form, document_stage: e.target.value as DocumentStage })
                  }
                >
                  {DOCUMENT_STAGES.map((ds) => (
                    <option key={ds} value={ds}>
                      {formatCodeLabel(ds)}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <FormField id="src-verif" label="Verification Status">
              {(props) => (
                <Select
                  {...props}
                  value={form.verification_status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      verification_status: e.target.value as SourceVerificationStatus,
                    })
                  }
                >
                  {VERIFICATION_STATUSES.map((vs) => (
                    <option key={vs} value={vs}>
                      {getVerificationBadgeMeta(vs).label}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              id="src-active"
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-5 w-5 accent-[var(--haq-admin-teal)]"
            />
            <label htmlFor="src-active" className="text-sm font-semibold text-[var(--haq-ink)]">
              Active in monitoring schedule
            </label>
          </div>
        </form>
      </Modal>

      {/* Source Details Modal (Section F) */}
      <Modal
        open={Boolean(detailSource)}
        onClose={() => setDetailSource(null)}
        title={detailSource ? detailSource.source_name : 'Source Details'}
        subtitle={detailSource ? `${detailSource.source_id} · ${detailSource.jurisdiction_code}` : ''}
        closeLabel="Close source details"
        size="xl"
        footer={
          detailSource ? (
            <>
              <Button variant="secondary" onClick={() => setDetailSource(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                leftIcon={<RefreshCw className="h-4 w-4" />}
                onClick={() => setSyncTarget(detailSource)}
                disabled={!detailSource.active}
              >
                Trigger Manual Sync
              </Button>
            </>
          ) : null
        }
      >
        {detailSource ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tone={getVerificationBadgeMeta(detailSource.verification_status).tone}
                label={getVerificationBadgeMeta(detailSource.verification_status).label}
              />
              <StatusBadge
                tone={detailSource.active ? 'safe' : 'danger'}
                label={detailSource.active ? 'Active' : 'Inactive'}
              />
              <StatusBadge tone="info" label={formatCodeLabel(detailSource.reliability_class)} />
            </div>

            {detailSource.last_known_failure ? (
              <AlertBanner tone="danger" title="Latest Recorded Source Error">
                {detailSource.last_known_failure}
              </AlertBanner>
            ) : null}

            <dl className="grid gap-3 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-[var(--haq-ink-muted)]">Original Website</dt>
                <dd className="mt-0.5 break-all">
                  <a
                    href={detailSource.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[var(--haq-admin-teal)] hover:underline"
                  >
                    {detailSource.official_url}
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--haq-ink-muted)]">
                  Issuing Authority & Department
                </dt>
                <dd className="mt-0.5 font-semibold">
                  {detailSource.issuing_authority} ({detailSource.department})
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--haq-ink-muted)]">
                  Update Schedule & Access
                </dt>
                <dd className="mt-0.5">
                  {formatCodeLabel(detailSource.update_frequency)} ·{' '}
                  {formatCodeLabel(detailSource.access_method)} ({detailSource.format_hint || 'auto'})
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--haq-ink-muted)]">
                  Verification & Document Stage
                </dt>
                <dd className="mt-0.5">
                  {formatCodeLabel(detailSource.verification_status)} ·{' '}
                  {formatCodeLabel(detailSource.document_stage)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--haq-ink-muted)]">
                  Last Checked / Last Successful Sync
                </dt>
                <dd className="mt-0.5">
                  {formatTimestamp(detailSource.last_checked_at)} /{' '}
                  {formatTimestamp(detailSource.last_successful_sync_at)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-[var(--haq-ink-muted)]">
                  Terms & Restrictions
                </dt>
                <dd className="mt-0.5 text-xs text-[var(--haq-ink-muted)]">
                  {detailSource.terms_and_restrictions}
                </dd>
              </div>
            </dl>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--haq-ink)]">
                Associated Documents ({detailDocs.length})
              </h3>
              {detailDocs.length === 0 ? (
                <p className="text-xs text-[var(--haq-ink-muted)]">
                  No documents ingested from this source yet.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {detailDocs.map((doc) => (
                    <li
                      key={doc.document_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] px-3 py-2"
                    >
                      <span className="font-semibold text-[var(--haq-ink)]">
                        {doc.document_title} (v{doc.document_version})
                      </span>
                      <span className="text-[var(--haq-ink-muted)]">
                        {doc.document_id} · {formatTimestamp(doc.retrieved_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--haq-ink)]">
                Ingestion History ({detailJobs.length}) & Recent Changes ({detailChanges.length})
              </h3>
              {detailJobs.length === 0 ? (
                <p className="text-xs text-[var(--haq-ink-muted)]">
                  No ingestion jobs recorded for this source yet.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {detailJobs.slice(0, 8).map((job) => {
                    const jb = getJobBadgeMeta(job);
                    return (
                      <li
                        key={job.job_id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold">{job.job_id}</span>
                          {job.error_info ? (
                            <p className="text-[var(--haq-danger)]">{job.error_info}</p>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge tone={jb.tone} label={jb.label} />
                          <span className="text-[var(--haq-ink-subtle)]">
                            {formatTimestamp(job.started_at)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {detailChanges.length > 0 ? (
                <ul className="space-y-1 text-xs text-[var(--haq-warn-surface-ink)]">
                  {detailChanges.map((chg) => (
                    <li key={chg.change_id}>
                      Change {chg.document_id}: v{chg.from_version} → v{chg.to_version} (
                      {chg.diff?.summary || 'updated'})
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleConfirmToggleActive}
        title={toggleTarget?.active ? 'Deactivate Source?' : 'Activate Source?'}
        description={
          toggleTarget?.active
            ? `Deactivating "${toggleTarget?.source_name}" stops scheduled monitoring while keeping existing documents and version history intact.`
            : `Activating "${toggleTarget?.source_name}" restores it to scheduled monitoring cycles.`
        }
        confirmLabel={toggleTarget?.active ? 'Deactivate Source' : 'Activate Source'}
        cancelLabel="Cancel"
        tone={toggleTarget?.active ? 'danger' : 'warn'}
        loading={toggling}
      />

      <ConfirmDialog
        open={Boolean(syncTarget)}
        onClose={() => setSyncTarget(null)}
        onConfirm={handleConfirmManualSync}
        title="Trigger Manual Source Sync?"
        description={`Run permitted manual fetch and extraction for "${syncTarget?.source_name}" (${syncTarget?.official_url}). Backend SSRF and robots.txt policies remain strictly enforced.`}
        confirmLabel="Run Manual Sync"
        cancelLabel="Cancel"
        tone="warn"
        loading={syncing}
      />
    </div>
  );
}
