import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  FileCheck2,
  FileClock,
  FolderGit2,
  Play,
  RefreshCw,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  StatusBadge,
} from '../components/ui';
import { INDIA_JURISDICTIONS } from '../data/jurisdictions';
import { formatCodeLabel, formatTimestamp } from './formatters';
import type {
  AdminSection,
  CollectionDocument,
  CollectionSource,
  CoverageMetadata,
  MonitorRunSummary,
} from './types';

interface Props {
  coverage: CoverageMetadata | null;
  sources: CollectionSource[];
  documents: CollectionDocument[];
  onNavigate: (section: AdminSection) => void;
  onRunMonitor: () => Promise<MonitorRunSummary>;
}

const JURISDICTION_MAP = new Map(INDIA_JURISDICTIONS.map((j) => [j.code, j.name_en]));

export function OverviewSection({
  coverage,
  sources,
  documents,
  onNavigate,
  onRunMonitor,
}: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [runningMonitor, setRunningMonitor] = useState(false);
  const [monitorResult, setMonitorResult] = useState<MonitorRunSummary | null>(null);
  const [monitorError, setMonitorError] = useState<string | null>(null);

  if (!coverage) {
    return (
      <EmptyState
        icon={<Database className="h-5 w-5" />}
        title="Overview data not loaded"
        description="Refresh the dashboard to load current source, document, and ingestion statistics from the backend."
      />
    );
  }

  const processedDocumentsCount = documents.filter(
    (d) =>
      d.extraction_status !== 'ocr_failed' &&
      d.extraction_status !== 'failed' &&
      d.extraction_status !== 'empty'
  ).length;

  const supersededOrOutdatedCount = documents.filter(
    (d) => d.supersession_status === 'superseded' || d.supersession_status === 'possible_amendment'
  ).length;

  const syncTimestamps = sources
    .map((s) => s.last_successful_sync_at)
    .filter((v): v is string => Boolean(v))
    .sort((a, b) => Date.parse(b) - Date.parse(a));
  const lastSuccessfulSync = syncTimestamps[0] || null;

  const jurisdictionEntries = Object.entries(coverage.by_jurisdiction || {}).sort(
    (a, b) => b[1].sources - a[1].sources
  );

  async function handleConfirmRunMonitor() {
    setRunningMonitor(true);
    setMonitorError(null);
    try {
      const summary = await onRunMonitor();
      setMonitorResult(summary);
      setConfirmOpen(false);
    } catch (err) {
      setMonitorError(err instanceof Error ? err.message : 'Scheduled monitoring failed.');
      setConfirmOpen(false);
    } finally {
      setRunningMonitor(false);
    }
  }

  const statCards = [
    {
      label: 'Registered Sources',
      value: coverage.total_sources,
      sub: `${coverage.active_sources} active`,
      icon: Database,
      section: 'sources' as AdminSection,
      tone: 'border-l-4 border-l-[var(--haq-info)]',
    },
    {
      label: 'Discovered Documents',
      value: coverage.total_documents,
      sub: `${coverage.total_historical_versions} archived versions`,
      icon: FolderGit2,
      section: 'documents' as AdminSection,
      tone: 'border-l-4 border-l-[var(--haq-admin-teal)]',
    },
    {
      label: 'Processed Documents',
      value: processedDocumentsCount,
      sub:
        documents.length === 0
          ? 'No documents ingested yet'
          : `${documents.length} total tracked`,
      icon: FileCheck2,
      section: 'documents' as AdminSection,
      tone: 'border-l-4 border-l-[var(--haq-safe)]',
    },
    {
      label: 'Awaiting Review',
      value: coverage.awaiting_review_documents,
      sub: 'Never auto-marked verified',
      icon: FileClock,
      section: 'documents' as AdminSection,
      tone: 'border-l-4 border-l-[var(--haq-warn)]',
    },
    {
      label: 'Failed Ingestion Jobs',
      value: coverage.failed_jobs,
      sub: `${coverage.total_jobs} total recorded jobs`,
      icon: AlertTriangle,
      section: 'jobs' as AdminSection,
      tone: 'border-l-4 border-l-[var(--haq-danger)]',
    },
    {
      label: 'Outdated / Possible Amendments',
      value: supersededOrOutdatedCount,
      sub: 'Superseded or changed documents',
      icon: RefreshCw,
      section: 'documents' as AdminSection,
      tone: 'border-l-4 border-l-[var(--haq-border-strong)]',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--haq-ink)]">Collection System Overview</h2>
          <p className="text-sm text-[var(--haq-ink-muted)]">
            Live metrics returned directly from the Part 2A administrative collection backend.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            leftIcon={<Play className="h-4 w-4" />}
            onClick={() => setConfirmOpen(true)}
            loading={runningMonitor}
          >
            Run Due Source Monitor
          </Button>
        </div>
      </div>

      {monitorError ? (
        <AlertBanner tone="danger" title="Scheduled monitor error">
          {monitorError}
        </AlertBanner>
      ) : null}

      {monitorResult ? (
        <AlertBanner
          tone={monitorResult.failed_count > 0 ? 'warn' : 'safe'}
          title="Scheduled Monitoring Completed"
          onDismiss={() => setMonitorResult(null)}
          dismissLabel="Dismiss"
        >
          Checked {monitorResult.checked_count} due source(s) at{' '}
          {formatTimestamp(monitorResult.ran_at)}: {monitorResult.succeeded_count} succeeded,{' '}
          {monitorResult.failed_count} failed.
        </AlertBanner>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className={['space-y-2', item.tone].join(' ')}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--haq-ink-muted)]">
                  {item.label}
                </span>
                <Icon className="h-4 w-4 shrink-0 text-[var(--haq-ink-subtle)]" aria-hidden="true" />
              </div>
              <p className="text-3xl font-extrabold tabular-nums text-[var(--haq-ink)]">
                {item.value}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs text-[var(--haq-ink-subtle)]">{item.sub}</span>
                <button
                  type="button"
                  onClick={() => onNavigate(item.section)}
                  className="text-xs font-bold text-[var(--haq-admin-teal)] underline-offset-2 hover:underline"
                >
                  Open
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--haq-ink)]">
              Synchronization & Database Health
            </h3>
            <StatusBadge
              tone={lastSuccessfulSync ? 'safe' : 'neutral'}
              label={lastSuccessfulSync ? 'Sync Recorded' : 'No Sync Yet'}
              icon={
                lastSuccessfulSync ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <Clock className="h-3.5 w-3.5" />
                )
              }
            />
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-3">
              <dt className="text-xs font-semibold text-[var(--haq-ink-muted)]">
                Last Successful Synchronization
              </dt>
              <dd className="mt-1 font-bold text-[var(--haq-ink)]">
                {lastSuccessfulSync ? formatTimestamp(lastSuccessfulSync) : 'No completed sync yet'}
              </dd>
            </div>
            <div className="rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-3">
              <dt className="text-xs font-semibold text-[var(--haq-ink-muted)]">
                PostgreSQL Sync Errors
              </dt>
              <dd className="mt-1 font-bold tabular-nums text-[var(--haq-ink)]">
                {coverage.db_errors_count}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--haq-ink)]">
              Coverage Snapshot by Registered Jurisdiction
            </h3>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('coverage')}>
              All 37 Jurisdictions
            </Button>
          </div>
          {jurisdictionEntries.length === 0 ? (
            <p className="text-sm text-[var(--haq-ink-muted)]">
              No jurisdiction coverage entries registered yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--haq-border)] text-xs text-[var(--haq-ink-muted)]">
                    <th className="py-2 pr-3 font-semibold">Jurisdiction</th>
                    <th className="py-2 px-3 font-semibold text-right">Sources</th>
                    <th className="py-2 pl-3 font-semibold text-right">Documents</th>
                  </tr>
                </thead>
                <tbody>
                  {jurisdictionEntries.map(([code, counts]) => (
                    <tr key={code} className="border-b border-[var(--haq-border)] last:border-b-0">
                      <td className="py-2 pr-3">
                        <span className="font-semibold text-[var(--haq-ink)]">
                          {JURISDICTION_MAP.get(code) || (code === 'IN-UP-LKO' ? 'Lucknow District (UP)' : code)}
                        </span>
                        <span className="ml-2 text-xs text-[var(--haq-ink-subtle)]">{code}</span>
                      </td>
                      <td className="py-2 px-3 text-right font-bold tabular-nums">
                        {counts.sources}
                      </td>
                      <td className="py-2 pl-3 text-right font-bold tabular-nums">
                        {counts.documents}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card className="space-y-3">
        <h3 className="text-base font-bold text-[var(--haq-ink)]">
          Recent Detected Content & Version Changes
        </h3>
        {!coverage.recent_changes || coverage.recent_changes.length === 0 ? (
          <p className="text-sm text-[var(--haq-ink-muted)]">
            No version changes detected yet. Version changes appear here when a re-synced source updates existing document text.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--haq-border)]">
            {coverage.recent_changes.map((chg) => (
              <li
                key={chg.change_id}
                className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5 text-sm">
                  <p className="font-semibold text-[var(--haq-ink)]">
                    {chg.document_id} ({chg.source_id}) — v{chg.from_version} → v{chg.to_version}
                  </p>
                  <p className="text-xs text-[var(--haq-ink-muted)]">
                    {chg.diff?.summary || formatCodeLabel('content_updated')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {chg.possible_legal_change_flagged ? (
                    <StatusBadge tone="warn" label="Possible Legal Change" />
                  ) : null}
                  <span className="text-xs text-[var(--haq-ink-subtle)]">
                    {formatTimestamp(chg.detected_at)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmRunMonitor}
        title="Run Scheduled Monitoring Cycle?"
        description="This checks all active due sources in the registry, respects SSRF and robots.txt rules, and creates ingestion jobs only for updated or due feeds."
        confirmLabel="Run Monitor Now"
        cancelLabel="Cancel"
        tone="warn"
        loading={runningMonitor}
      />
    </div>
  );
}
