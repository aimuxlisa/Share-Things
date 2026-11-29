'use client';

import { createContext, useContext, useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type FieldContextValue = { id: string; hintId?: string; errorId?: string; invalid: boolean };

const FieldContext = createContext<FieldContextValue | null>(null);

/** Связывает поле с подписью, подсказкой и ошибкой через id и aria-атрибуты. */
export function useField() {
  return useContext(FieldContext);
}

export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <FieldContext.Provider value={{ id, hintId, errorId, invalid: !!error }}>
      <div className={cn('grid gap-1.5', className)}>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {children}
        {hint && !error && (
          <p id={hintId} className="text-sm text-muted wrap-anywhere">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="text-sm text-danger wrap-anywhere">
            {error}
          </p>
        )}
      </div>
    </FieldContext.Provider>
  );
}

/** Общие классы полей ввода. */
export const controlClass =
  'w-full min-w-0 rounded-[var(--radius-ctl)] border border-line bg-surface-2 px-4 text-[15px] text-text transition-colors duration-150 placeholder:text-muted hover:border-[color-mix(in_srgb,var(--line)_60%,var(--text))] focus-visible:border-accent disabled:opacity-50 aria-invalid:border-danger';
