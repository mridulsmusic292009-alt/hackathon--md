import React from 'react';
import {
  AlertCircle,
  Archive,
  BellRing,
  BookOpen,
  CheckCircle2,
  CircleDot,
  Clock,
} from 'lucide-react';
import type { CaseStatus, UILanguage } from '../../types';

export type SemanticTone = 'info' | 'safe' | 'warn' | 'danger' | 'accent' | 'neutral';

export interface StatusBadgeProps {
  tone?: SemanticTone;
  caseStatus?: CaseStatus;
  lang?: UILanguage;
  label?: string;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
}

const CASE_STATUS_META: Record<
  CaseStatus,
  {
    tone: SemanticTone;
    en: string;
    hi: string;
    Icon: typeof CircleDot;
  }
> = {
  new: { tone: 'info', en: 'New', hi: 'नया मामला', Icon: CircleDot },
  understanding: { tone: 'accent', en: 'Understanding', hi: 'समझा जा रहा है', Icon: BookOpen },
  action_required: { tone: 'warn', en: 'Action required', hi: 'कार्रवाई बाकी', Icon: AlertCircle },
  waiting_response: {
    tone: 'info',
    en: 'Waiting for department',
    hi: 'विभाग के जवाब की प्रतीक्षा',
    Icon: Clock,
  },
  follow_up_required: {
    tone: 'danger',
    en: 'Follow-up required',
    hi: 'फॉलो-अप ज़रूरी',
    Icon: BellRing,
  },
  resolved: { tone: 'safe', en: 'Resolved', hi: 'सुलझ गया', Icon: CheckCircle2 },
  archived: { tone: 'neutral', en: 'Archived', hi: 'संग्रहीत', Icon: Archive },
};

const TONE_CLASSES: Record<SemanticTone, string> = {
  info: 'bg-[var(--haq-info-surface)] text-[var(--haq-info-surface-ink)] border-[var(--haq-info-border)]',
  safe: 'bg-[var(--haq-safe-surface)] text-[var(--haq-safe-surface-ink)] border-[var(--haq-safe-border)]',
  warn: 'bg-[var(--haq-warn-surface)] text-[var(--haq-warn-surface-ink)] border-[var(--haq-warn-border)]',
  danger: 'bg-[var(--haq-danger-surface)] text-[var(--haq-danger-surface-ink)] border-[var(--haq-danger-border)]',
  accent: 'bg-[var(--haq-accent-surface)] text-[var(--haq-accent-surface-ink)] border-[var(--haq-accent-border)]',
  neutral: 'bg-[var(--haq-neutral-surface)] text-[var(--haq-neutral-surface-ink)] border-[var(--haq-neutral-border)]',
};

export function StatusBadge({
  tone,
  caseStatus,
  lang = 'en',
  label,
  icon,
  size = 'sm',
}: StatusBadgeProps) {
  const statusMeta = caseStatus ? CASE_STATUS_META[caseStatus] : undefined;
  const resolvedTone: SemanticTone = tone ?? statusMeta?.tone ?? 'neutral';
  const resolvedLabel = label ?? (statusMeta ? (lang === 'hi' ? statusMeta.hi : statusMeta.en) : '');

  let resolvedIcon: React.ReactNode = icon;
  if (!resolvedIcon && statusMeta) {
    const StatusIcon = statusMeta.Icon;
    resolvedIcon = <StatusIcon className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />;
  }

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full border font-semibold leading-tight',
        size === 'md' ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs',
        TONE_CLASSES[resolvedTone],
      ].join(' ')}
    >
      {resolvedIcon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {resolvedIcon}
        </span>
      ) : null}
      <span>{resolvedLabel}</span>
    </span>
  );
}
