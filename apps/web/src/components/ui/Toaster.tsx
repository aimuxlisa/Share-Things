'use client';

import { useTheme } from 'next-themes';
import { Toaster as Sonner } from 'sonner';

/** Тосты в стиле Pink Graphite; тема берётся из next-themes. */
export function Toaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Sonner
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position="bottom-center"
      offset={{ bottom: 'calc(88px + env(safe-area-inset-bottom))' }}
      toastOptions={{
        classNames: {
          toast:
            '!rounded-[var(--radius-ctl)] !border !border-line !bg-surface !text-text !font-sans !shadow-[0_16px_40px_-12px_rgb(0_0_0/0.35)]',
          description: '!text-muted',
          actionButton: '!bg-accent !text-on-accent !rounded-full',
          success: '[&_[data-icon]]:!text-signal',
          error: '[&_[data-icon]]:!text-danger',
        },
      }}
    />
  );
}

export { toast } from 'sonner';
