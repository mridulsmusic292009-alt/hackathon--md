import { useMemo, useState } from 'react';
import {
  Activity,
  Eye,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  Select,
  StatusBadge,
} from '../components/ui';
import { formatCodeLabel, formatTimestamp, getJobBadgeMeta } from './formatters';
import type {
  CollectionSource,
  IngestOutcome,
  IngestionJob,
  MonitorRunSummary,
} from './types';

interface Props {
  jobs: IngestionJob[];
  sources: CollectionSource[];
  onTriggerIngest: (sourceId: string) => Promise<IngestOutcome>;
  onRetryJob: (jobId: string) => Promise<IngestOutcome>;
  onRunMonitor: () => Promise<MonitorRunSummary>;
}

const PAGE_SIZE = 10;

export function JobsSection({
  jobs,
  sources,
  onTriggerIngest,
  onRetryJob,
  onRunMonitor,
}: Props) {
  const sourceMap = useMemo(() => new Map(sources.map((s) => [s.source_id, s])), [sources]);
  const activeSources = useMemo(() => sources.filter((s) => s.active), [sources]);

  const [selectedSourceId, setSelectedSourceId] = useState(
    () => activeSources[0]?.source_id || sources[0]?.source_id || ''
  );
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [inspectJob, setInspectJob] = useState<IngestionJob | null>(null);
  const [retryTarget, setRetryTarget] = useState<IngestionJob | null>(null);
  const [confirmIngestOpen, setConfirmIngestOpen] = useState(false);
  const [confirmMonitorOpen, setConfirmMonitorOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'safe' | 'warn' | 'danger';
    title: string;
    message: string;
  } | null>(null);

  const effectiveManualSourceId = selectedSourceId || activeSources[0]?.source_id || '';

  const filtered = useMemo(() => {
    return jobs.filter((j) => {
      if (sourceFilter !== 'all' && j.source_id !== sourceFilter) return false;
      if (statusFilter === 'failed' && j.status !== 'failed' && !j.failed_count) return false;
      if (
        statusFilter === 'completed' &&
        j.status !== 'completed' &&
        j.status !== 'completed_no_change'
      ) {
        return false;
      }
      if (statusFilter === 'partial' && !(j.failed_count && j.succeeded_count)) return false;
      return true;
    });
  }, [jobs, sourceFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function showIngestFeedback(prefix: string, outcome: IngestOutcome) {
    if (outcome.ok) {
      setFeedback({
        tone: outcome.job.failed_count > 0 ? 'warn' : 'safe',
        title: `${prefix}: ${formatCodeLabel(outcome.action || outcome.job.status)}`,
        message: `Job ${outcome.job.job_id} — Retrieved: ${outcome.job.retrieved_count}, Succeeded: ${outcome.job.succeeded_count}, Duplicates skipped: ${outcome.job.duplicate_count || 0}.`,
      });
    } else {
      setFeedback({
        tone: 'danger',
        title: `${prefix} Failed`,
        message: `Job ${outcome.job.job_id} failed: ${outcome.error || outcome.job.error_info || 'Ingestion error'}`,
      });
    }
  }

  async function handleConfirmIngest() {
    if (!effectiveManualSourceId) return;
    setBusy(true);
    try {
      const outcome = await onTriggerIngest(effectiveManualSourceId);
      showIngestFeedback('Manual Ingestion', outcome);
      setConfirmIngestOpen(false);
    } catch (err) {
      setFeedback({
        tone: 'danger',
        title: 'Manual Ingestion Request Failed',
        message: err instanceof Error ? err.message : 'Unable to start ingestion job.',
      });
      setConfirmIngestOpen(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmRetry() {
    if (!retryTarget) return;
    setBusy(true);
    try {
      const outcome = await onRetryJob(retryTarget.job_id);
      showIngestFeedback('Job Retry', outcome);
      setRetryTarget(null);
    } catch (err) {
      setFeedback({
        tone: 'danger',
        title: 'Retry Request Failed',
        message: err instanceof Error ? err.message : 'Could not retry failed job.',
      });
      setRetryTarget(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmMonitor() {
    setBusy(true);
    try {
      const summary = await onRunMonitor();
      setFeedback({
        tone: summary.failed_count > 0 && summary.succeeded_count > 0
          ? 'warn'
          : summary.failed_count > 0
            ? 'danger'
            : 'safe',
        title: 'Due Source Monitoring Finished',
        message: `Checked ${summary.checked_count} due source(s): ${summary.succeeded_count} succeeded, ${summary.failed_count} failed.`,
      });
      setConfirmMonitorOpen(false);
    } catch (err) {
      setFeedback({
        tone: 'danger',
        title: 'Scheduled Monitor Failed',
        message: err instanceof Error ? err.message : 'Unable to run scheduled monitoring.',
      });
      setConfirmMonitorOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--haq-ink)]">Ingestion Monitor</h2>
          <p className="text-sm text-[var(--haq-ink-muted)]">
            Track manual and scheduled ingestion jobs, inspect failures, and retry eligible failed runs.
          </p>
        </div>
        <Button
          variant="secondary"
          size="md"
          leftIcon={<Play className="h-4 w-4" />}
          onClick={() => setConfirmMonitorOpen(true)}
          loading={busy}
        >
          Run Due Monitor
        </Button>
      </div>

      {feedback ? (
        <AlertBanner
          tone={feedback.tone}
          title={feedback.title}
          onDismiss={() => setFeedback(null)}
          dismissLabel="Dismiss"
        >
          {feedback.message}
        </AlertBanner>
      ) : null}

      <Card padding="sm" className="grid items-center gap-3 md:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center md:col-span-2">
          <Select
            aria-label="Select source for manual ingestion"
            value={effectiveManualSourceId}
            onChange={(e) => setSelectedSourceId(e.target.value)}
            disabled={activeSources.length === 0}
          >
            {activeSources.length === 0 ? (
              <option value="">No active sources available</option>
            ) : (
              activeSources.map((src) => (
                <option key={src.source_id} value={src.source_id}>
                  {src.source_name} ({src.source_id})
                </option>
              ))
            )}
          </Select>
          <Button
            variant="primary"
            size="md"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            disabled={!effectiveManualSourceId || busy}
            onClick={() => setConfirmIngestOpen(true)}
            className="shrink-0"
          >
            Trigger Manual Ingestion
          </Button>
        </div>

        <Select
          aria-label="Filter jobs by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Job Statuses</option>
          <option value="completed">Succeeded / No Change</option>
          <option value="partial">Partial Success</option>
          <option value="failed">Failed Jobs</option>
        </Select>

        <Select
          aria-label="Filter jobs by source"
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">All Sources</option>
          {sources.map((s) => (
            <option key={s.source_id} value={s.source_id}>
              {s.source_id} — {s.source_name}
            </option>
          ))}
        </Select>
      </Card>

      {jobs.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No ingestion jobs recorded yet"
          description="Select an active source above to trigger a manual ingestion job or run due source monitoring."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No jobs match active filters"
          description="Clear the status or source filter to inspect the complete job history."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setStatusFilter('all');
                setSourceFilter('all');
                setPage(1);
              }}
            >
              Show All Jobs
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
                    <th className="px-4 py-3 font-bold">Job ID</th>
                    <th className="px-3 py-3 font-bold">Source</th>
                    <th className="px-3 py-3 font-bold">Start / Finish</th>
                    <th className="px-3 py-3 font-bold">Status</th>
                    <th className="px-3 py-3 font-bold">Counts (Ret / Ok / Fail)</th>
                    <th className="px-3 py-3 font-bold">Error Summary</th>
                    <th className="px-4 py-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--haq-border)]">
                  {pageItems.map((job) => {
                    const src = sourceMap.get(job.source_id);
                    const badge = getJobBadgeMeta(job);
                    const canRetry = job.status === 'failed' || job.failed_count > 0;
                    return (
                      <tr key={job.job_id} className="align-top hover:bg-[var(--haq-bg)]/70">
                        <td className="px-4 py-3 text-xs">
                          <div className="font-bold text-[var(--haq-ink)]">{job.job_id}</div>
                          <div className="text-[var(--haq-ink-subtle)]">
                            {formatCodeLabel(job.trigger_type || 'manual')}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="font-semibold text-[var(--haq-ink)]">
                            {src?.source_name || job.source_id}
                          </div>
                          <div className="text-[var(--haq-ink-subtle)]">{job.source_id}</div>
                        </td>
                        <td className="px-3 py-3 text-xs text-[var(--haq-ink-muted)]">
                          <div>Start: {formatTimestamp(job.started_at)}</div>
                          <div>End: {formatTimestamp(job.finished_at)}</div>
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge tone={badge.tone} label={badge.label} />
                        </td>
                        <td className="px-3 py-3 text-xs font-bold tabular-nums">
                          {job.retrieved_count} / {job.succeeded_count} / {job.failed_count}
                        </td>
                        <td className="px-3 py-3 text-xs">
                          {job.error_info ? (
                            <span className="font-semibold text-[var(--haq-danger)]">
                              {job.error_info}
                            </span>
                          ) : (
                            <span className="text-[var(--haq-ink-subtle)]">None</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<Eye className="h-3.5 w-3.5" />}
                              onClick={() => setInspectJob(job)}
                            >
                              Inspect
                            </Button>
                            {canRetry ? (
                              <Button
                                variant="danger"
                                size="sm"
                                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                                onClick={() => setRetryTarget(job)}
                              >
                                Retry
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          </div>

          <div className="space-y-3 md:hidden">
            {pageItems.map((job) => {
              const badge = getJobBadgeMeta(job);
              const canRetry = job.status === 'failed' || job.failed_count > 0;
              return (
                <Card key={job.job_id} className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[var(--haq-ink)]">{job.job_id}</h3>
                      <p className="text-xs text-[var(--haq-ink-muted)]">{job.source_id}</p>
                    </div>
                    <StatusBadge tone={badge.tone} label={badge.label} />
                  </div>
                  <p className="text-xs text-[var(--haq-ink-muted)]">
                    Retrieved {job.retrieved_count} · Succeeded {job.succeeded_count} · Failed{' '}
                    {job.failed_count} · {formatTimestamp(job.started_at)}
                  </p>
                  {job.error_info ? (
                    <p className="text-xs font-semibold text-[var(--haq-danger)]">
                      {job.error_info}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setInspectJob(job)}>
                      Inspect Job
                    </Button>
                    {canRetry ? (
                      <Button variant="danger" size="sm" onClick={() => setRetryTarget(job)}>
                        Retry Job
                      </Button>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--haq-ink-muted)]">
            <span>
              Showing {pageItems.length} of {filtered.length} job(s) (page {safePage} of{' '}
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

      <Modal
        open={Boolean(inspectJob)}
        onClose={() => setInspectJob(null)}
        title={inspectJob ? `Ingestion Job: ${inspectJob.job_id}` : 'Job Details'}
        subtitle={inspectJob ? `Source: ${inspectJob.source_id}` : ''}
        closeLabel="Close job details"
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setInspectJob(null)}>
            Close
          </Button>
        }
      >
        {inspectJob ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tone={getJobBadgeMeta(inspectJob).tone}
                label={getJobBadgeMeta(inspectJob).label}
              />
              {inspectJob.transient_error ? (
                <StatusBadge tone="warn" label="Transient Error (Retry Eligible)" />
              ) : null}
            </div>
            {inspectJob.error_info ? (
              <AlertBanner tone="danger" title="Recorded Error">
                {inspectJob.error_info}
                {inspectJob.status_code ? ` (HTTP ${inspectJob.status_code})` : ''}
              </AlertBanner>
            ) : null}
            <dl className="grid gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-bg)] p-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-[var(--haq-ink-muted)]">Trigger Type</dt>
                <dd className="font-bold">{inspectJob.trigger_type || 'manual'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--haq-ink-muted)]">Status Code</dt>
                <dd className="font-bold">{inspectJob.status_code ?? '—'}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--haq-ink-muted)]">Started</dt>
                <dd>{formatTimestamp(inspectJob.started_at)}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--haq-ink-muted)]">Completed</dt>
                <dd>{formatTimestamp(inspectJob.finished_at)}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--haq-ink-muted)]">Retrieved / Succeeded</dt>
                <dd className="font-bold tabular-nums">
                  {inspectJob.retrieved_count} / {inspectJob.succeeded_count}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[var(--haq-ink-muted)]">Duplicates / Failed</dt>
                <dd className="font-bold tabular-nums">
                  {inspectJob.duplicate_count || 0} / {inspectJob.failed_count}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirmIngestOpen}
        onClose={() => setConfirmIngestOpen(false)}
        onConfirm={handleConfirmIngest}
        title="Trigger Manual Source Ingestion?"
        description={`Fetch, extract, quality-check, and version content from "${sourceMap.get(effectiveManualSourceId)?.source_name || effectiveManualSourceId}".`}
        confirmLabel="Start Ingestion"
        cancelLabel="Cancel"
        tone="warn"
        loading={busy}
      />

      <ConfirmDialog
        open={Boolean(retryTarget)}
        onClose={() => setRetryTarget(null)}
        onConfirm={handleConfirmRetry}
        title="Retry Failed Ingestion Job?"
        description={`Retry ingestion for source "${retryTarget?.source_id}" from failed job ${retryTarget?.job_id}.`}
        confirmLabel="Retry Job"
        cancelLabel="Cancel"
        tone="danger"
        loading={busy}
      />

      <ConfirmDialog
        open={confirmMonitorOpen}
        onClose={() => setConfirmMonitorOpen(false)}
        onConfirm={handleConfirmMonitor}
        title="Run Scheduled Monitoring Cycle?"
        description="Checks active due sources and runs retries on transient errors."
        confirmLabel="Run Monitor"
        cancelLabel="Cancel"
        tone="warn"
        loading={busy}
      />
    </div>
  );
}
