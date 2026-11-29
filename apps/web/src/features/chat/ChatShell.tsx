'use client';

import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { cn } from '@/lib/cn';
import { ConversationList } from './ConversationList';

/** Две колонки на десктопе; на телефоне — список или открытый диалог. */
export function ChatShell({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id?: string }>();
  return (
    <RequireAuth>
      {() => (
        <div className="-mx-4 grid h-[calc(100dvh-4rem-4.5rem)] grid-cols-[minmax(0,1fr)] overflow-hidden border-line sm:mx-0 sm:my-6 sm:h-[calc(100dvh-10rem)] sm:rounded-[var(--radius-card)] sm:border lg:grid-cols-[340px_minmax(0,1fr)] lg:h-[calc(100dvh-8rem)]">
          <aside
            aria-label="Диалоги"
            className={cn('overflow-y-auto border-line lg:block lg:border-r', id && 'hidden')}
          >
            <h1 className="px-4 pt-4 font-display text-2xl font-extrabold tracking-tight">Чаты</h1>
            <ConversationList />
          </aside>
          <section className={cn('min-h-0', !id && 'hidden lg:block')}>{children}</section>
        </div>
      )}
    </RequireAuth>
  );
}
