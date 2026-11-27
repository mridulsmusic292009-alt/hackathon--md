import { useId } from 'react';
import { Trash2 } from 'lucide-react';
import { IconButton } from './Button';
import { Card } from './Card';
import { Input } from './FormControls';
import { SourceRefTag } from './SourceRefTag';
import { StatusBadge, type SemanticTone } from './StatusBadge';

export interface ChecklistRowProps {
  id: string;
  label: string;
  whyNeeded: string;
  whereToGet?: string;
  requirementLevel: 'source_specified' | 'commonly_useful' | 'custom';
  requirementLabel: string;
  status: 'available' | 'unavailable' | 'not_applicable';
  statusLabels: {
    available: string;
    unavailable: string;
    not_applicable: string;
  };
  onStatusChange: (status: 'available' | 'unavailable' | 'not_applicable') => void;
  obtainedFrom?: string;
  obtainedFromLabel?: string;
  onObtainedFromChange?: (value: string) => void;
  sourceIds?: string[];
  onRemove?: () => void;
  removeLabel?: string;
}

const REQUIREMENT_TONES: Record<ChecklistRowProps['requirementLevel'], SemanticTone> = {
  source_specified: 'safe',
  commonly_useful: 'info',
  custom: 'neutral',
};

const STATUS_ACTIVE_STYLES: Record<ChecklistRowProps['status'], string> = {
  available:
    'bg-[var(--haq-safe)] text-[var(--haq-safe-ink)] border-[var(--haq-safe)]',
  unavailable:
    'bg-[var(--haq-warn)] text-[var(--haq-warn-ink)] border-[var(--haq-warn)]',
  not_applicable:
    'bg-[var(--haq-neutral)] text-[var(--haq-neutral-ink)] border-[var(--haq-neutral)]',
};

export function ChecklistRow({
  id,
  label,
  whyNeeded,
  whereToGet,
  requirementLevel,
  requirementLabel,
  status,
  statusLabels,
  onStatusChange,
  obtainedFrom = '',
  obtainedFromLabel = 'Obtained from / note',
  onObtainedFromChange,
  sourceIds,
  onRemove,
  removeLabel = 'Remove item',
}: ChecklistRowProps) {
  const obtainedInputId = useId();

  const statusOptions: Array<'available' | 'unavailable' | 'not_applicable'> = [
    'available',
    'unavailable',
    'not_applicable',
  ];

  return (
    <Card as="article" data-checklist-id={id} padding="md" className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <StatusBadge tone={REQUIREMENT_TONES[requirementLevel]} label={requirementLabel} />
          <h3 className="text-base font-bold leading-snug text-[var(--haq-ink)]">{label}</h3>
          <p className="text-sm leading-relaxed text-[var(--haq-ink-muted)]">{whyNeeded}</p>
          {whereToGet ? (
            <p className="text-xs leading-relaxed text-[var(--haq-ink-subtle)]">{whereToGet}</p>
          ) : null}
        </div>
        {onRemove ? (
          <IconButton
            variant="ghost"
            ariaLabel={removeLabel}
            icon={<Trash2 className="h-4 w-4" strokeWidth={1.85} />}
            onClick={onRemove}
          />
        ) : null}
      </div>

      {sourceIds && sourceIds.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {sourceIds.map((srcId) => (
            <SourceRefTag
              key={srcId}
              sourceId={srcId}
              verified={requirementLevel === 'source_specified'}
            />
          ))}
        </div>
      ) : null}

      <div
        role="group"
        aria-label={label}
        className="flex flex-wrap gap-2"
      >
        {statusOptions.map((opt) => {
          const pressed = status === opt;
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={pressed}
              onClick={() => onStatusChange(opt)}
              className={[
                'inline-flex min-h-[44px] items-center justify-center rounded-[var(--haq-radius-md)] border px-3.5 py-2 text-xs font-bold transition-colors',
                pressed
                  ? STATUS_ACTIVE_STYLES[opt]
                  : 'border-[var(--haq-border-strong)] bg-[var(--haq-surface)] text-[var(--haq-ink)] hover:bg-[var(--haq-surface-muted)]',
              ].join(' ')}
            >
              {statusLabels[opt]}
            </button>
          );
        })}
      </div>

      {onObtainedFromChange ? (
        <div className="space-y-1">
          <label
            htmlFor={obtainedInputId}
            className="block text-xs font-semibold text-[var(--haq-ink-muted)]"
          >
            {obtainedFromLabel}
          </label>
          <Input
            id={obtainedInputId}
            value={obtainedFrom}
            onChange={(e) => onObtainedFromChange(e.target.value)}
          />
        </div>
      ) : null}
    </Card>
  );
}
