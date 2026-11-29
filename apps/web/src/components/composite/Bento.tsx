import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/** Бенто-сетка: 1 колонка на телефоне, 2 на планшете, 4 на десктопе. */
export function BentoGrid({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'grid auto-rows-[minmax(160px,auto)] grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-4',
        className,
      )}
      {...props}
    />
  );
}

const span = {
  1: '',
  2: 'sm:col-span-2',
  3: 'sm:col-span-2 lg:col-span-3',
  4: 'sm:col-span-2 lg:col-span-4',
} as const;

export function BentoCell({
  cols = 1,
  rows = 1,
  tone = 'surface',
  className,
  ...props
}: ComponentProps<'div'> & {
  cols?: keyof typeof span;
  rows?: 1 | 2;
  tone?: 'surface' | 'accent' | 'inverse';
}) {
  return (
    <div
      className={cn(
        'relative min-w-0 overflow-hidden rounded-[var(--radius-card)] p-5',
        span[cols],
        rows === 2 && 'sm:row-span-2',
        tone === 'surface' && 'border border-line bg-surface',
        tone === 'accent' && 'bg-accent text-on-accent',
        tone === 'inverse' && 'bg-text text-bg',
        className,
      )}
      {...props}
    />
  );
}
