import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'safe';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--haq-primary)] text-[var(--haq-primary-ink)] border border-[var(--haq-primary)] hover:bg-[var(--haq-primary-hover)]',
  accent:
    'bg-[var(--haq-accent)] text-[var(--haq-accent-ink)] border border-[var(--haq-accent)] hover:bg-[var(--haq-accent-hover)]',
  secondary:
    'bg-[var(--haq-surface)] text-[var(--haq-ink)] border border-[var(--haq-border-strong)] hover:bg-[var(--haq-surface-muted)]',
  ghost:
    'bg-transparent text-[var(--haq-ink)] border border-transparent hover:bg-[var(--haq-surface-muted)] hover:border-[var(--haq-border)]',
  danger:
    'bg-[var(--haq-danger)] text-[var(--haq-danger-ink)] border border-[var(--haq-danger)] hover:bg-[var(--haq-danger-hover)]',
  safe:
    'bg-[var(--haq-safe)] text-[var(--haq-safe-ink)] border border-[var(--haq-safe)] hover:bg-[var(--haq-safe-hover)]',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3 py-2 text-xs',
  md: 'min-h-[44px] px-4 py-2 text-sm',
  lg: 'min-h-[48px] px-5 py-2.5 text-base',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    disabled,
    className = '',
    type = 'button',
    children,
    ...rest
  },
  ref
) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-[var(--haq-radius-md)] font-bold leading-snug transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-55',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : leftIcon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {leftIcon}
        </span>
      ) : null}
      <span>{children}</span>
      {!loading && rightIcon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {rightIcon}
        </span>
      ) : null}
    </button>
  );
});

export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  ariaLabel: string;
  icon: React.ReactNode;
  variant?: 'secondary' | 'ghost' | 'primary' | 'accent' | 'danger';
  size?: 'md' | 'lg';
  pressed?: boolean;
  expanded?: boolean;
  tooltip?: string;
}

const ICON_BUTTON_SIZES: Record<'md' | 'lg', string> = {
  md: 'min-h-[44px] min-w-[44px] p-2',
  lg: 'min-h-[48px] min-w-[48px] p-2.5',
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    ariaLabel,
    icon,
    variant = 'secondary',
    size = 'md',
    pressed,
    expanded,
    tooltip,
    title,
    className = '',
    type = 'button',
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={ariaLabel}
      aria-pressed={pressed}
      aria-expanded={expanded}
      title={tooltip ?? title}
      className={[
        'inline-flex shrink-0 items-center justify-center rounded-[var(--haq-radius-md)] font-bold transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-55',
        BUTTON_VARIANTS[variant],
        ICON_BUTTON_SIZES[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <span className="inline-flex items-center justify-center" aria-hidden="true">
        {icon}
      </span>
    </button>
  );
});
