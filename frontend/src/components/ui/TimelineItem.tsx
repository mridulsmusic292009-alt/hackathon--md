import React from 'react';
import { Building2, Calendar, CheckSquare, FileText, Square } from 'lucide-react';
import type { TimelineProvenance } from '../../types';
import { IconButton } from './Button';
import { Card } from './Card';
import { SourceRefTag } from './SourceRefTag';
import { StatusBadge, type SemanticTone } from './StatusBadge';

export interface TimelineItemProps {
  id: string;
  title: string;
  date?: string;
  stepNumber?: number;
  completed?: boolean;
  onToggleComplete?: () => void;
  toggleAriaLabel?: string;
  provenance?: TimelineProvenance;
  provenanceLabel?: string;
  referenceNumber?: string;
  department?: string;
  responseSummary?: string;
  nextFollowUpDate?: string;
  notes?: string;
  sourceIds?: string[];
  actions?: React.ReactNode;
}

const PROVENANCE_TONE: Record<TimelineProvenance, SemanticTone> = {
  official_source_verified: 'safe',
  haq_guidance: 'info',
  citizen_entry: 'neutral',
};

const PROVENANCE_DEFAULT_LABEL: Record<TimelineProvenance, string> = {
  official_source_verified: 'Official source verified',
  haq_guidance: 'Haq guidance',
  citizen_entry: 'Citizen entry',
};

export function TimelineItem({
  id,
  title,
  date,
  stepNumber,
  completed = false,
  onToggleComplete,
  toggleAriaLabel,
  provenance,
  provenanceLabel,
  referenceNumber,
  department,
  responseSummary,
  nextFollowUpDate,
  notes,
  sourceIds,
  actions,
}: TimelineItemProps) {
  return (
    <Card
      as="article"
      data-timeline-id={id}
      surface={completed ? 'muted' : 'default'}
      padding="md"
      className="space-y-3"
    >
      <div className="flex items-start gap-3">
        {onToggleComplete ? (
          <IconButton
            variant={completed ? 'primary' : 'secondary'}
            ariaLabel={toggleAriaLabel || title}
            pressed={completed}
            icon={
              completed ? (
                <CheckSquare className="h-5 w-5" strokeWidth={1.85} />
              ) : (
                <Square className="h-5 w-5" strokeWidth={1.85} />
              )
            }
            onClick={onToggleComplete}
          />
        ) : null}

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {typeof stepNumber === 'number' ? (
              <span className="inline-flex min-h-[24px] items-center rounded-full border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] px-2 py-0.5 text-xs font-bold tabular-nums text-[var(--haq-ink)]">
                #{stepNumber}
              </span>
            ) : null}
            {provenance ? (
              <StatusBadge
                tone={PROVENANCE_TONE[provenance]}
                label={provenanceLabel || PROVENANCE_DEFAULT_LABEL[provenance]}
              />
            ) : null}
            {date ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-[var(--haq-ink-muted)]">
                <Calendar className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                <span>{date}</span>
              </span>
            ) : null}
          </div>

          <h3
            className={[
              'text-base font-bold leading-snug text-[var(--haq-ink)]',
              completed ? 'line-through opacity-80' : '',
            ].join(' ')}
          >
            {title}
          </h3>
        </div>

        {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
      </div>

      {referenceNumber || department || nextFollowUpDate ? (
        <dl className="grid gap-2 rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface-muted)] p-3 text-xs sm:grid-cols-2">
          {department ? (
            <div className="flex items-start gap-1.5">
              <Building2
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--haq-ink-muted)]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <dd className="min-w-0 break-words font-semibold text-[var(--haq-ink)]">{department}</dd>
            </div>
          ) : null}
          {referenceNumber ? (
            <div className="flex items-start gap-1.5">
              <FileText
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--haq-ink-muted)]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <dd className="min-w-0 break-all font-semibold tabular-nums text-[var(--haq-ink)]">
                {referenceNumber}
              </dd>
            </div>
          ) : null}
          {nextFollowUpDate ? (
            <div className="flex items-start gap-1.5">
              <Calendar
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--haq-accent)]"
                strokeWidth={1.85}
                aria-hidden="true"
              />
              <dd className="min-w-0 font-semibold tabular-nums text-[var(--haq-ink)]">
                {nextFollowUpDate}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {responseSummary ? (
        <p className="text-sm leading-relaxed text-[var(--haq-ink)]">{responseSummary}</p>
      ) : null}

      {notes ? (
        <p className="text-sm leading-relaxed text-[var(--haq-ink-muted)]">{notes}</p>
      ) : null}

      {sourceIds && sourceIds.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {sourceIds.map((srcId) => (
            <SourceRefTag key={srcId} sourceId={srcId} verified={provenance === 'official_source_verified'} />
          ))}
        </div>
      ) : null}
    </Card>
  );
}
