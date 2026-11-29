'use client';

import { X } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type OverlayProps = {
  trigger: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const overlayClass =
  'fixed inset-0 z-50 bg-[rgb(10_10_12/0.55)] backdrop-blur-[2px] data-[state=open]:animate-[fade-in_200ms_var(--ease-out)]';

function Header({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <D.Title className="font-display text-xl font-bold">{title}</D.Title>
        {description && (
          <D.Description className="mt-1 text-[15px] text-muted">{description}</D.Description>
        )}
      </div>
      <D.Close
        aria-label="Закрыть"
        className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
      >
        <X size={18} aria-hidden />
      </D.Close>
    </div>
  );
}

/** Модальное окно по центру. */
export function Dialog({ trigger, title, description, children, ...root }: OverlayProps) {
  return (
    <D.Root {...root}>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal>
        <D.Overlay className={overlayClass} />
        <D.Content
          {...(!description && { 'aria-describedby': undefined })}
          className="fixed top-1/2 left-1/2 z-50 grid max-h-[90dvh] w-[min(560px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 gap-5 overflow-y-auto rounded-[var(--radius-card)] border border-line bg-surface p-6 data-[state=open]:animate-[pop-in_250ms_var(--ease-out)]"
        >
          <Header title={title} description={description} />
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Шторка: снизу на телефоне, справа на десктопе. Для фильтров, корзины, меню. */
export function Sheet({
  trigger,
  title,
  description,
  children,
  className,
  ...root
}: OverlayProps & { className?: string }) {
  return (
    <D.Root {...root}>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <D.Portal>
        <D.Overlay className={overlayClass} />
        <D.Content
          {...(!description && { 'aria-describedby': undefined })}
          className={cn(
            'fixed z-50 grid content-start gap-5 overflow-y-auto border-line bg-surface p-6',
            'inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[var(--radius-card)] border-t pb-[max(24px,env(safe-area-inset-bottom))] data-[state=open]:animate-[sheet-up_300ms_var(--ease-out)]',
            'md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-[420px] md:rounded-none md:rounded-l-[var(--radius-card)] md:border-t-0 md:border-l md:data-[state=open]:animate-[sheet-left_300ms_var(--ease-out)]',
            className,
          )}
        >
          <span aria-hidden className="mx-auto -mt-2 h-1 w-10 rounded-full bg-line md:hidden" />
          <Header title={title} description={description} />
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Закрывает ближайшее окно или шторку (например, кнопка «Показать результаты»). */
export const DialogClose = D.Close;
