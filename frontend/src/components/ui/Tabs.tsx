import React, { useRef } from 'react';

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  ariaLabel: string;
  items: Array<TabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
  variant?: 'pill' | 'underline';
}

export function Tabs<T extends string = string>({
  ariaLabel,
  items,
  value,
  onChange,
  size = 'md',
  variant = 'pill',
}: TabsProps<T>) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function moveFocus(currentIndex: number, direction: 'prev' | 'next' | 'first' | 'last') {
    const enabledIndices = items
      .map((item, idx) => (!item.disabled ? idx : -1))
      .filter((idx) => idx !== -1);
    if (enabledIndices.length === 0) return;

    let targetIndex = enabledIndices[0];
    if (direction === 'first') {
      targetIndex = enabledIndices[0];
    } else if (direction === 'last') {
      targetIndex = enabledIndices[enabledIndices.length - 1];
    } else if (direction === 'next') {
      const pos = enabledIndices.indexOf(currentIndex);
      targetIndex = enabledIndices[(pos + 1) % enabledIndices.length];
    } else {
      const pos = enabledIndices.indexOf(currentIndex);
      targetIndex = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
    }

    const nextItem = items[targetIndex];
    if (nextItem) {
      tabRefs.current[targetIndex]?.focus();
      onChange(nextItem.id);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      moveFocus(index, 'next');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      moveFocus(index, 'prev');
    } else if (e.key === 'Home') {
      e.preventDefault();
      moveFocus(index, 'first');
    } else if (e.key === 'End') {
      e.preventDefault();
      moveFocus(index, 'last');
    }
  }

  const sizeClass =
    size === 'sm' ? 'min-h-[44px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2 text-sm';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={[
        'flex flex-wrap gap-1.5',
        variant === 'underline' ? 'border-b border-[var(--haq-border)] pb-1.5' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item, index) => {
        const active = item.id === value;
        const variantClass =
          variant === 'underline'
            ? active
              ? 'border-b-2 border-[var(--haq-primary)] bg-[var(--haq-surface-muted)] text-[var(--haq-ink)] rounded-t-[var(--haq-radius-md)]'
              : 'border-b-2 border-transparent text-[var(--haq-ink-muted)] hover:bg-[var(--haq-surface-muted)] hover:text-[var(--haq-ink)] rounded-t-[var(--haq-radius-md)]'
            : active
              ? 'border border-[var(--haq-primary)] bg-[var(--haq-primary)] text-[var(--haq-primary-ink)] rounded-[var(--haq-radius-md)]'
              : 'border border-[var(--haq-border)] bg-[var(--haq-surface)] text-[var(--haq-ink)] hover:bg-[var(--haq-surface-muted)] rounded-[var(--haq-radius-md)]';

        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={[
              'inline-flex items-center gap-1.5 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
              sizeClass,
              variantClass,
            ].join(' ')}
          >
            {item.icon ? (
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
            {item.badge !== undefined ? (
              <span
                className={[
                  'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums',
                  active && variant === 'pill'
                    ? 'bg-[var(--haq-surface)] text-[var(--haq-ink)]'
                    : 'bg-[var(--haq-surface-muted)] text-[var(--haq-ink)]',
                ].join(' ')}
              >
                {item.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
