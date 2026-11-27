import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'section' | 'article' | 'div';
  surface?: 'default' | 'muted' | 'elevated';
  tone?: 'default' | 'accent' | 'danger' | 'safe' | 'warn' | 'info';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const SURFACE_STYLES: Record<NonNullable<CardProps['surface']>, string> = {
  default: 'bg-[var(--haq-surface)] border-[var(--haq-border)] shadow-[var(--haq-shadow-sm)]',
  muted: 'bg-[var(--haq-surface-muted)] border-[var(--haq-border)]',
  elevated: 'bg-[var(--haq-surface-elevated)] border-[var(--haq-border-strong)] shadow-[var(--haq-shadow-md)]',
};

const TONE_STYLES: Record<Exclude<NonNullable<CardProps['tone']>, 'default'>, string> = {
  accent: 'bg-[var(--haq-accent-surface)] border-[var(--haq-accent-border)] shadow-[var(--haq-shadow-sm)]',
  danger: 'bg-[var(--haq-danger-surface)] border-[var(--haq-danger-border)] shadow-[var(--haq-shadow-sm)]',
  safe: 'bg-[var(--haq-safe-surface)] border-[var(--haq-safe-border)] shadow-[var(--haq-shadow-sm)]',
  warn: 'bg-[var(--haq-warn-surface)] border-[var(--haq-warn-border)] shadow-[var(--haq-shadow-sm)]',
  info: 'bg-[var(--haq-info-surface)] border-[var(--haq-info-border)] shadow-[var(--haq-shadow-sm)]',
};

const PADDING_STYLES: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-3.5',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

export function Card({
  as = 'div',
  surface = 'default',
  tone = 'default',
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  const Component = as;
  const appearance = tone === 'default' ? SURFACE_STYLES[surface] : TONE_STYLES[tone];

  return (
    <Component
      className={[
        'rounded-[var(--haq-radius-lg)] border text-[var(--haq-ink)]',
        appearance,
        PADDING_STYLES[padding],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </Component>
  );
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, badge, actions, className = '' }: PageHeaderProps) {
  return (
    <header
      className={[
        'flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        {badge ? <div className="flex flex-wrap items-center gap-2">{badge}</div> : null}
        <h1 className="text-2xl font-bold leading-[1.35] tracking-tight text-[var(--haq-ink)] sm:text-[1.75rem]">
          {title}
        </h1>
        {subtitle ? (
          <p className="max-w-[var(--haq-measure-prose)] text-sm leading-relaxed text-[var(--haq-ink-muted)] sm:text-base">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
    </header>
  );
}
