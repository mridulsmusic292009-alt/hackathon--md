import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { IconButton } from './Button';
import type { SemanticTone } from './StatusBadge';

export interface AlertBannerProps {
  tone: Exclude<SemanticTone, 'neutral'>;
  title?: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  urgent?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
}

const BANNER_STYLES: Record<Exclude<SemanticTone, 'neutral'>, string> = {
  danger:
    'bg-[var(--haq-danger-surface)] border-[var(--haq-danger-border)] text-[var(--haq-danger-surface-ink)]',
  warn: 'bg-[var(--haq-warn-surface)] border-[var(--haq-warn-border)] text-[var(--haq-warn-surface-ink)]',
  safe: 'bg-[var(--haq-safe-surface)] border-[var(--haq-safe-border)] text-[var(--haq-safe-surface-ink)]',
  info: 'bg-[var(--haq-info-surface)] border-[var(--haq-info-border)] text-[var(--haq-info-surface-ink)]',
  accent:
    'bg-[var(--haq-accent-surface)] border-[var(--haq-accent-border)] text-[var(--haq-accent-surface-ink)]',
};

function DefaultToneIcon({ tone }: { tone: Exclude<SemanticTone, 'neutral'> }) {
  if (tone === 'danger' || tone === 'warn') {
    return <AlertTriangle className="h-5 w-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />;
  }
  if (tone === 'safe') {
    return <CheckCircle2 className="h-5 w-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />;
  }
  return <Info className="h-5 w-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />;
}

export function AlertBanner({
  tone,
  title,
  children,
  icon,
  actions,
  urgent,
  onDismiss,
  dismissLabel = 'Dismiss',
}: AlertBannerProps) {
  const isUrgent = Boolean(urgent || tone === 'danger');

  return (
    <div
      role={isUrgent ? 'alert' : 'status'}
      aria-live={isUrgent ? 'assertive' : 'polite'}
      className={[
        'rounded-[var(--haq-radius-lg)] border p-3.5 sm:p-4',
        BANNER_STYLES[tone],
      ].join(' ')}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex shrink-0" aria-hidden="true">
          {icon ?? <DefaultToneIcon tone={tone} />}
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          {title ? <p className="text-sm font-bold leading-snug">{title}</p> : null}
          <div className="text-sm leading-relaxed">{children}</div>
          {actions ? <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div> : null}
        </div>
        {onDismiss ? (
          <IconButton
            variant="ghost"
            ariaLabel={dismissLabel}
            icon={<X className="h-4 w-4" strokeWidth={1.85} />}
            onClick={onDismiss}
          />
        ) : null}
      </div>
    </div>
  );
}

