'use client';

import { Check, ChevronDown } from 'lucide-react';
import { Select as S } from 'radix-ui';
import { cn } from '@/lib/cn';
import { controlClass, useField } from './Field';

export type SelectOption = { value: string; label: string };

export function Select({
  options,
  value,
  onValueChange,
  placeholder = 'Выберите',
  className,
  'aria-label': ariaLabel,
}: {
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  /** Нужен, когда у списка нет видимой подписи через Field. */
  'aria-label'?: string;
}) {
  const field = useField();
  return (
    <S.Root value={value} onValueChange={onValueChange}>
      <S.Trigger
        id={field?.id}
        aria-label={field ? undefined : ariaLabel}
        aria-invalid={field?.invalid || undefined}
        aria-describedby={[field?.hintId, field?.errorId].filter(Boolean).join(' ') || undefined}
        className={cn(
          controlClass,
          'flex h-12 items-center justify-between gap-2 text-left data-placeholder:text-muted',
          className,
        )}
      >
        <S.Value placeholder={placeholder} />
        <S.Icon>
          <ChevronDown size={18} className="text-muted" aria-hidden />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-[min(var(--radix-select-content-available-height),320px)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[var(--radius-ctl)] border border-line bg-surface p-1 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.35)]"
        >
          <S.Viewport>
            {options.map((o) => (
              <S.Item
                key={o.value}
                value={o.value}
                className="relative flex h-10 cursor-pointer items-center rounded-[10px] pr-9 pl-3 text-[15px] outline-none select-none data-highlighted:bg-surface-2"
              >
                <S.ItemText>{o.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-3">
                  <Check size={16} className="text-accent-text" aria-hidden />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
