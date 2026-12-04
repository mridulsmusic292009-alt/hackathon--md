import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { Button, IconButton } from './Button';

// Module-level modal stack and scroll-lock ref-counting for nested dialogs
interface ModalStackEntry {
  id: symbol;
  panel: HTMLDivElement | null;
}

const modalStack: ModalStackEntry[] = [];
let previousBodyOverflow: string | null = null;

function syncTopModalAttribute() {
  const topEntry = modalStack[modalStack.length - 1];
  for (const entry of modalStack) {
    if (!entry.panel) continue;
    if (entry === topEntry) {
      entry.panel.setAttribute('data-haq-modal-top', 'true');
    } else {
      entry.panel.removeAttribute('data-haq-modal-top');
    }
  }
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');

  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.getAttribute('aria-hidden') !== 'true' &&
      (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0)
  );
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  closeLabel: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  bare?: boolean;
  titleId?: string;
  closeOnEscape?: boolean;
  closeOnBackdropClick?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const MODAL_SIZES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  closeLabel,
  size = 'lg',
  bare = false,
  titleId: externalTitleId,
  closeOnEscape = true,
  closeOnBackdropClick = true,
  initialFocusRef,
  footer,
  children,
}: ModalProps) {
  const internalTitleId = useId();
  const titleId = externalTitleId || internalTitleId;
  const subtitleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeOnEscapeRef = useRef(closeOnEscape);
  closeOnEscapeRef.current = closeOnEscape;

  useEffect(() => {
    if (!open) return;

    const modalId = Symbol('haq-modal');
    const panelEl = panelRef.current;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    modalStack.push({ id: modalId, panel: panelEl });
    syncTopModalAttribute();
    if (modalStack.length === 1) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    const frameId = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const explicitTarget = initialFocusRef?.current;
      if (explicitTarget && panel.contains(explicitTarget)) {
        explicitTarget.focus();
        return;
      }
      const focusables = getFocusableElements(panel);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    });

    function handleKeyDown(e: KeyboardEvent) {
      const topEntry = modalStack[modalStack.length - 1];
      if (!topEntry || topEntry.id !== modalId) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (closeOnEscapeRef.current) {
          onCloseRef.current();
        }
        return;
      }

      if (e.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement;

        if (e.shiftKey) {
          if (activeEl === first || !panel.contains(activeEl)) {
            e.preventDefault();
            last.focus();
          }
        } else if (activeEl === last || !panel.contains(activeEl)) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', handleKeyDown, true);

      panelEl?.removeAttribute('data-haq-modal-top');
      const idx = modalStack.findIndex((entry) => entry.id === modalId);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }
      syncTopModalAttribute();
      if (modalStack.length === 0) {
        document.body.style.overflow = previousBodyOverflow ?? '';
        previousBodyOverflow = null;
      }
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [open, initialFocusRef]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-[3px] sm:p-4"
      style={{ backgroundColor: 'var(--haq-scrim)' }}
      onMouseDown={(e) => {
        if (closeOnBackdropClick && e.target === e.currentTarget) {
          onCloseRef.current();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={!bare && subtitle ? subtitleId : undefined}
        tabIndex={-1}
        className={
          bare
            ? 'flex max-h-[94vh] w-full max-w-[440px] flex-col overflow-hidden rounded-[20px] border border-[#E5ECF6] bg-[var(--haq-surface)] text-[var(--haq-ink)] shadow-[0_24px_60px_-12px_rgba(15,47,95,0.28)]'
            : [
                'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-[var(--haq-radius-lg)] border border-[var(--haq-border-strong)] bg-[var(--haq-surface)] text-[var(--haq-ink)] shadow-[var(--haq-shadow-md)]',
                MODAL_SIZES[size],
              ].join(' ')
        }
      >
        {bare ? (
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-[var(--haq-border)] px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1 space-y-1">
                <h2 id={titleId} className="text-lg font-bold leading-snug text-[var(--haq-ink)]">
                  {title}
                </h2>
                {subtitle ? (
                  <p id={subtitleId} className="text-sm leading-relaxed text-[var(--haq-ink-muted)]">
                    {subtitle}
                  </p>
                ) : null}
              </div>
              <IconButton
                variant="ghost"
                ariaLabel={closeLabel}
                icon={<X className="h-5 w-5" strokeWidth={1.85} />}
                onClick={() => onCloseRef.current()}
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>

            {footer ? (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--haq-border)] bg-[var(--haq-surface-muted)] px-4 py-3 sm:px-5">
                {footer}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'danger' | 'warn';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  loading = false,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      closeLabel={cancelLabel}
      size="sm"
      closeOnBackdropClick={false}
      initialFocusRef={cancelRef}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'accent'}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-[var(--haq-ink)]">{description}</p>
    </Modal>
  );
}
