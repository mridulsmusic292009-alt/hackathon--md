import React from 'react';
import type { NavTab } from '../../types';

export interface NavItemProps {
  id: NavTab | string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
  badgeCount?: number;
  badgeTone?: 'accent' | 'danger' | 'neutral';
  badgeAriaLabel?: string;
  className?: string;
  /** 'top' = light underline tab, 'bar' = solid coloured Indian portal navbar tab, 'bottom' = mobile bottom-bar item */
  variant?: 'top' | 'bar' | 'bottom';
  /** Shorter visible text for tight layouts; `label` stays the accessible name. */
  shortLabel?: string;
}

const BADGE_TONES: Record<NonNullable<NavItemProps['badgeTone']>, string> = {
  accent: 'bg-[var(--haq-accent)] text-[var(--haq-accent-ink)]',
  danger: 'bg-[var(--haq-danger)] text-[var(--haq-danger-ink)]',
  neutral:
    'bg-[var(--haq-neutral-surface)] text-[var(--haq-neutral-surface-ink)] border border-[var(--haq-neutral-border)]',
};

export function NavItem({
  id,
  label,
  icon,
  active,
  onClick,
  badgeCount,
  badgeTone = 'accent',
  badgeAriaLabel,
  className = '',
  variant = 'top',
  shortLabel,
}: NavItemProps) {
  const badge =
    typeof badgeCount === 'number' && badgeCount > 0 ? (
      <span
        aria-label={badgeAriaLabel}
        className={[
          'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[0.7rem] font-extrabold leading-none tabular-nums',
          variant === 'bottom' ? 'absolute right-1 top-1' : 'ml-1',
          BADGE_TONES[badgeTone],
        ].join(' ')}
      >
        {badgeCount}
      </span>
    ) : null;

  if (variant === 'bottom') {
    return (
      <button
        type="button"
        data-nav-id={id}
        onClick={onClick}
        aria-current={active ? 'page' : undefined}
        aria-label={label}
        className={[
          'relative flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[var(--haq-radius-md)] px-0.5 py-1 text-[0.7rem] font-bold leading-tight transition-colors',
          active
            ? 'bg-[var(--haq-surface-muted)] text-[var(--haq-primary)]'
            : 'text-[var(--haq-ink-muted)] hover:bg-[var(--haq-surface-muted)]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span className="inline-flex h-6 w-6 items-center justify-center" aria-hidden="true">
          {icon}
        </span>
        <span aria-hidden="true" className="block max-w-full break-words text-center">
          {shortLabel ?? label}
        </span>
        {badge}
      </button>
    );
  }

  if (variant === 'bar') {
    return (
      <button
        type="button"
        data-nav-id={id}
        onClick={onClick}
        aria-current={active ? 'page' : undefined}
        className={[
          'inline-flex min-h-[46px] cursor-pointer items-center gap-1.5 px-2.5 py-2.5 text-xs font-bold whitespace-nowrap transition-colors duration-150 lg:gap-2 lg:px-3.5 lg:text-sm',
          active
            ? 'bg-[var(--haq-primary)] text-[var(--haq-primary-ink)]'
            : 'text-[var(--haq-navbar-ink)] hover:bg-white/15',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
          {icon}
        </span>
        <span className="leading-snug">{label}</span>
        {badge}
      </button>
    );
  }

  return (
    <button
      type="button"
      data-nav-id={id}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={[
        'inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-t-[var(--haq-radius-md)] border-b-[3px] px-3 py-2 text-[0.875rem] font-semibold whitespace-nowrap transition-colors duration-150',
        active
          ? 'border-[var(--haq-primary)] bg-[var(--haq-surface-muted)] font-bold text-[var(--haq-primary)]'
          : 'border-transparent text-[var(--haq-ink)] hover:border-[var(--haq-border-strong)] hover:bg-[var(--haq-surface-muted)]/60 hover:text-[var(--haq-primary)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden="true">
        {icon}
      </span>
      <span className="leading-snug">{label}</span>
      {badge}
    </button>
  );
}
