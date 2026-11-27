import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { AlertBanner } from './AlertBanner';
import { Button } from './Button';
import { Card } from './Card';

export interface LoadingSkeletonProps {
  label: string;
  lines?: number;
  variant?: 'card' | 'list' | 'guidance';
}

export function LoadingSkeleton({ label, lines = 3, variant = 'card' }: LoadingSkeletonProps) {
  return (
    <Card role="status" aria-live="polite" padding="md" className="space-y-4">
      <p className="text-sm font-semibold text-[var(--haq-ink-muted)]">{label}</p>
      {variant === 'guidance' ? (
        <div className="space-y-3 animate-pulse motion-reduce:animate-none" aria-hidden="true">
          <div className="h-6 w-2/3 rounded-[var(--haq-radius-sm)] bg-[var(--haq-surface-muted)]" />
          <div className="h-4 w-full rounded-[var(--haq-radius-sm)] bg-[var(--haq-surface-muted)]" />
          <div className="h-4 w-5/6 rounded-[var(--haq-radius-sm)] bg-[var(--haq-surface-muted)]" />
          <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
            <div className="h-20 rounded-[var(--haq-radius-md)] bg-[var(--haq-surface-muted)]" />
            <div className="h-20 rounded-[var(--haq-radius-md)] bg-[var(--haq-surface-muted)]" />
          </div>
        </div>
      ) : variant === 'list' ? (
        <div className="space-y-2.5 animate-pulse motion-reduce:animate-none" aria-hidden="true">
          {Array.from({ length: lines }).map((_, idx) => (
            <div
              key={idx}
              className="h-14 w-full rounded-[var(--haq-radius-md)] bg-[var(--haq-surface-muted)]"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5 animate-pulse motion-reduce:animate-none" aria-hidden="true">
          {Array.from({ length: lines }).map((_, idx) => (
            <div
              key={idx}
              className={[
                'h-4 rounded-[var(--haq-radius-sm)] bg-[var(--haq-surface-muted)]',
                idx === lines - 1 ? 'w-3/4' : 'w-full',
              ].join(' ')}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
}: EmptyStateProps) {
  return (
    <Card surface="muted" padding="lg" className="space-y-3 text-left">
      <div className="flex items-start gap-3">
        <span
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface)] text-[var(--haq-ink)]"
          aria-hidden="true"
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-lg font-bold leading-snug text-[var(--haq-ink)]">{title}</h2>
          <p className="max-w-[var(--haq-measure-prose)] text-sm leading-relaxed text-[var(--haq-ink-muted)]">
            {description}
          </p>
        </div>
      </div>
      {action || secondaryAction ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {action}
          {secondaryAction}
        </div>
      ) : null}
    </Card>
  );
}

export interface ErrorStateProps {
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
  actions?: React.ReactNode;
}

export function ErrorState({
  title,
  message,
  retryLabel = 'Retry',
  onRetry,
  actions,
}: ErrorStateProps) {
  return (
    <Card tone="danger" padding="md" role="alert" aria-live="assertive" className="space-y-3">
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-6 w-6 shrink-0 text-[var(--haq-danger-surface-ink)]"
          strokeWidth={1.85}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-base font-bold leading-snug text-[var(--haq-danger-surface-ink)]">
            {title}
          </h2>
          <p className="text-sm leading-relaxed text-[var(--haq-danger-surface-ink)]">{message}</p>
        </div>
      </div>
      {onRetry || actions ? (
        <div className="flex flex-wrap items-center gap-2">
          {onRetry ? (
            <Button
              variant="primary"
              size="md"
              leftIcon={<RotateCcw className="h-4 w-4" strokeWidth={1.85} />}
              onClick={onRetry}
            >
              {retryLabel}
            </Button>
          ) : null}
          {actions}
        </div>
      ) : null}
    </Card>
  );
}

export interface SuccessBannerProps {
  message: string;
  detail?: string;
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
}

export function SuccessBanner({
  message,
  detail,
  action,
  onDismiss,
  dismissLabel,
}: SuccessBannerProps) {
  return (
    <AlertBanner
      tone="safe"
      title={detail ? message : undefined}
      actions={action}
      onDismiss={onDismiss}
      dismissLabel={dismissLabel}
    >
      {detail ?? message}
    </AlertBanner>
  );
}
