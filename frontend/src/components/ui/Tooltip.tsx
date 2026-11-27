import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

export interface TooltipProps {
  triggerLabel: string;
  content: string;
  icon?: React.ReactNode;
}

export function Tooltip({ triggerLabel, content, icon }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const offsetXRef = useRef(0);
  const tipId = useId();
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      offsetXRef.current = 0;
      setOffsetX(0);
      return;
    }

    function updatePosition() {
      const tip = tooltipRef.current;
      if (!tip) return;

      const margin = 8;
      const vw = Math.min(
        window.innerWidth,
        document.documentElement.clientWidth || window.innerWidth
      );
      const rect = tip.getBoundingClientRect();
      const naturalLeft = rect.left - offsetXRef.current;
      const naturalRight = rect.right - offsetXRef.current;

      let nextOffset = 0;
      if (naturalRight > vw - margin) {
        nextOffset = vw - margin - naturalRight;
      }
      if (naturalLeft + nextOffset < margin) {
        nextOffset = margin - naturalLeft;
      }

      if (Math.abs(nextOffset - offsetXRef.current) > 0.1) {
        offsetXRef.current = nextOffset;
        setOffsetX(nextOffset);
      }
    }

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, content]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;

      // Only dismiss if no modal is open, or this tooltip belongs to the topmost open modal
      const topDialog =
        document.querySelector('[data-haq-modal-top="true"]') ??
        (() => {
          const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
          return dialogs.length > 0 ? dialogs[dialogs.length - 1] : null;
        })();

      if (topDialog && !topDialog.contains(containerRef.current)) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    }

    function handlePointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  return (
    <span ref={containerRef} className="relative inline-flex items-center">
      <button
        ref={buttonRef}
        type="button"
        aria-label={triggerLabel}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--haq-radius-md)] border border-[var(--haq-border)] bg-[var(--haq-surface)] text-[var(--haq-ink)] hover:bg-[var(--haq-surface-muted)]"
      >
        <span className="inline-flex items-center justify-center" aria-hidden="true">
          {icon ?? <HelpCircle className="h-4 w-4" strokeWidth={1.85} />}
        </span>
      </button>

      {open ? (
        <span
          ref={tooltipRef}
          id={tipId}
          role="tooltip"
          style={{ left: `${offsetX}px` }}
          className="absolute top-full z-40 mt-1.5 w-max max-w-[min(280px,calc(100vw-1rem))] rounded-[var(--haq-radius-md)] border border-[var(--haq-border-strong)] bg-[var(--haq-surface-elevated)] p-3 text-xs font-medium leading-relaxed text-[var(--haq-ink)] shadow-[var(--haq-shadow-md)]"
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
