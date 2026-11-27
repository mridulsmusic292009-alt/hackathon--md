import React, { useId, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Card } from './Card';
import type { SemanticTone } from './StatusBadge';

export interface InfoPanelProps {
  tone?: SemanticTone;
  title: string;
  headingLevel?: 'h2' | 'h3';
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export function InfoPanel({
  tone = 'neutral',
  title,
  headingLevel = 'h2',
  icon,
  badge,
  collapsible = false,
  defaultOpen = true,
  children,
}: InfoPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();
  const HeadingTag = headingLevel;
  const cardTone = tone === 'neutral' ? 'default' : tone;
  const cardSurface = tone === 'neutral' ? 'muted' : 'default';

  return (
    <Card as="section" tone={cardTone} surface={cardSurface} padding="md" className="space-y-3">
      <HeadingTag className="text-base font-bold leading-snug text-[var(--haq-ink)] sm:text-lg">
        {collapsible ? (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={contentId}
            onClick={() => setOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[var(--haq-radius-md)] text-left"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              {icon ? (
                <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                  {icon}
                </span>
              ) : null}
              <span>{title}</span>
              {badge}
            </span>
            <span className="inline-flex shrink-0 items-center" aria-hidden="true">
              {open ? (
                <ChevronUp className="h-5 w-5" strokeWidth={1.85} />
              ) : (
                <ChevronDown className="h-5 w-5" strokeWidth={1.85} />
              )}
            </span>
          </button>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            {icon ? (
              <span className="inline-flex shrink-0 items-center" aria-hidden="true">
                {icon}
              </span>
            ) : null}
            <span>{title}</span>
            {badge}
          </span>
        )}
      </HeadingTag>

      {(!collapsible || open) ? (
        <div id={contentId} className="space-y-2 text-sm leading-relaxed text-[var(--haq-ink)]">
          {children}
        </div>
      ) : null}
    </Card>
  );
}
