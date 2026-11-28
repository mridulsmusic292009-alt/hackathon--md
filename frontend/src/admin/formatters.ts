import type { SemanticTone } from '../components/ui';

export function formatTimestamp(iso?: string | null): string {
  if (!iso) return 'Never';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return iso;
  return new Date(parsed).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatCodeLabel(value?: string | null): string {
  if (!value) return '—';
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getVerificationBadgeMeta(status?: string | null): {
  tone: SemanticTone;
  label: string;
} {
  switch (status) {
    case 'official_source_confirmed':
      return { tone: 'safe', label: 'Official Confirmed' };
    case 'reviewed':
      return { tone: 'info', label: 'Reviewed' };
    case 'awaiting_review':
      return { tone: 'warn', label: 'Awaiting Review' };
    default:
      return { tone: 'neutral', label: formatCodeLabel(status || 'unverified') };
  }
}

export function getJobBadgeMeta(job: {
  status?: string | null;
  succeeded_count?: number;
  failed_count?: number;
}): { tone: SemanticTone; label: string } {
  const status = job.status || '';
  if (status === 'failed' || (job.failed_count && !job.succeeded_count)) {
    return { tone: 'danger', label: 'Failed' };
  }
  if (status === 'partial_success' || (job.failed_count && job.succeeded_count)) {
    return { tone: 'warn', label: 'Partial Success' };
  }
  if (status === 'completed_no_change') {
    return { tone: 'info', label: 'Completed (No Change)' };
  }
  if (status === 'completed' || status === 'succeeded') {
    return { tone: 'safe', label: 'Succeeded' };
  }
  return { tone: 'neutral', label: formatCodeLabel(status || 'unknown') };
}

export function getSupersessionBadgeMeta(status?: string | null): {
  tone: SemanticTone;
  label: string;
} {
  if (status === 'superseded') return { tone: 'danger', label: 'Superseded' };
  if (status === 'possible_amendment') return { tone: 'warn', label: 'Possible Amendment' };
  return { tone: 'safe', label: 'Current' };
}
