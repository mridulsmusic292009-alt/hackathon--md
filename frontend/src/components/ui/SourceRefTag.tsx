import { BookOpen, ExternalLink, ShieldCheck } from 'lucide-react';

export interface SourceRefTagProps {
  sourceId: string;
  label?: string;
  href?: string;
  verified?: boolean;
  onSelect?: (sourceId: string) => void;
}

export function SourceRefTag({
  sourceId,
  label,
  href,
  verified = false,
  onSelect,
}: SourceRefTagProps) {
  const displayText = label || sourceId;
  const wrapClass = /^https?:\/\//i.test(displayText) ? 'min-w-0 break-all' : 'min-w-0 break-words';
  const Icon = verified ? ShieldCheck : BookOpen;
  const toneClasses = verified
    ? 'bg-[var(--haq-safe-surface)] text-[var(--haq-safe-surface-ink)] border-[var(--haq-safe-border)]'
    : 'bg-[var(--haq-info-surface)] text-[var(--haq-info-surface-ink)] border-[var(--haq-info-border)]';

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={[
          'inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 rounded-[var(--haq-radius-md)] border px-3 py-1.5 text-xs font-semibold underline-offset-2 hover:underline',
          toneClasses,
        ].join(' ')}
      >
        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
        <span className={wrapClass}>{displayText}</span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
      </a>
    );
  }

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(sourceId)}
        className={[
          'inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 rounded-[var(--haq-radius-md)] border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90',
          toneClasses,
        ].join(' ')}
      >
        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
        <span className={wrapClass}>{displayText}</span>
      </button>
    );
  }

  return (
    <span
      className={[
        'inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        toneClasses,
      ].join(' ')}
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
      <span className={wrapClass}>{displayText}</span>
    </span>
  );
}
