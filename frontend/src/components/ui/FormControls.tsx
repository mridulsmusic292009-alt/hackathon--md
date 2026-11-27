import React from 'react';

export interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  optionalText?: string;
  requiredText?: string;
  hint?: string;
  error?: string;
  children: (a11yProps: {
    id: string;
    'aria-invalid'?: boolean;
    'aria-required'?: boolean;
    'aria-describedby'?: string;
  }) => React.ReactNode;
}

export function FormField({
  id,
  label,
  required = false,
  optionalText,
  requiredText,
  hint,
  error,
  children,
}: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm font-bold leading-snug text-[var(--haq-ink)]"
      >
        <span>{label}</span>
        {required && requiredText ? (
          <span className="text-xs font-semibold text-[var(--haq-accent)]">({requiredText})</span>
        ) : !required && optionalText ? (
          <span className="text-xs font-medium text-[var(--haq-ink-subtle)]">({optionalText})</span>
        ) : null}
      </label>

      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-required': required ? true : undefined,
        'aria-describedby': describedBy,
      })}

      {hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-[var(--haq-ink-muted)]">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-semibold leading-relaxed text-[var(--haq-danger)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

const CONTROL_BASE =
  'min-h-[44px] w-full rounded-[var(--haq-radius-md)] bg-[var(--haq-surface)] px-3 py-2 text-base leading-[1.5] text-[var(--haq-ink)] placeholder:text-[var(--haq-ink-subtle)] disabled:cursor-not-allowed disabled:opacity-60';

function getControlBorder(hasError?: boolean): string {
  return hasError
    ? 'border-2 border-[var(--haq-danger-border)]'
    : 'border border-[var(--haq-border-strong)]';
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { hasError = false, className = '', ...rest },
  ref
) {
  return (
    <input
      ref={ref}
      className={[CONTROL_BASE, getControlBorder(hasError), className].filter(Boolean).join(' ')}
      {...rest}
    />
  );
});

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { hasError = false, className = '', children, ...rest },
  ref
) {
  return (
    <select
      ref={ref}
      className={[CONTROL_BASE, getControlBorder(hasError), className].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </select>
  );
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
  maxLength?: number;
  currentLength?: number;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { hasError = false, maxLength, currentLength, value, defaultValue, className = '', ...rest },
  ref
) {
  const computedLength =
    typeof currentLength === 'number'
      ? currentLength
      : typeof value === 'string'
        ? value.length
        : typeof defaultValue === 'string'
          ? defaultValue.length
          : 0;

  return (
    <div className="space-y-1">
      <textarea
        ref={ref}
        maxLength={maxLength}
        value={value}
        defaultValue={defaultValue}
        className={[CONTROL_BASE, 'min-h-[96px] resize-y', getControlBorder(hasError), className]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      />
      {typeof maxLength === 'number' ? (
        <div className="flex justify-end">
          <span
            className={[
              'text-xs font-semibold tabular-nums',
              computedLength >= maxLength
                ? 'text-[var(--haq-danger)]'
                : 'text-[var(--haq-ink-subtle)]',
            ].join(' ')}
          >
            {computedLength} / {maxLength}
          </span>
        </div>
      ) : null}
    </div>
  );
});
