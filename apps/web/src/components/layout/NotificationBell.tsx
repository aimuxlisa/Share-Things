'use client';

import { Bell } from 'lucide-react';
import Link from 'next/link';
import { DropdownMenu as M } from 'radix-ui';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

type Notice = {
  id: string;
  type: string;
  payload: { bookingId?: string; title?: string };
  read: boolean;
  createdAt: string;
};

const TEXT: Record<string, string> = {
  'booking.requested': 'Новый запрос на аренду',
  'booking.instant': 'Вашу вещь забронировали',
  'booking.approved': 'Бронь подтверждена',
  'booking.rejected': 'Запрос отклонён',
  'booking.cancelled': 'Бронь отменена',
  'booking.expired': 'Бронь истекла',
};

/** Центр уведомлений (TASKS 8.7): опрос раз в минуту, открытие отмечает всё прочитанным. */
export function NotificationBell() {
  const { status } = useAuth();
  const [data, setData] = useState<{ unread: number; items: Notice[] } | null>(null);

  const load = useCallback(() => {
    api<{ unread: number; items: Notice[] }>('/notifications')
      .then(setData)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (status !== 'authenticated') return;
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [status, load]);

  if (status !== 'authenticated') return null;
  const unread = data?.unread ?? 0;

  return (
    <M.Root
      onOpenChange={(open) => {
        if (open && unread > 0) {
          void api('/notifications/read', { method: 'POST' }).then(() =>
            setData((d) => d && { unread: 0, items: d.items }),
          );
        }
      }}
    >
      <M.Trigger
        aria-label={unread ? `Уведомления, непрочитанных: ${unread}` : 'Уведомления'}
        className="relative grid size-10 place-items-center rounded-full hover:bg-surface-2"
      >
        <Bell size={20} aria-hidden />
        {unread > 0 && (
          <span className="absolute top-1 right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-accent px-1 font-mono text-[11px] font-bold text-on-accent">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </M.Trigger>
      <M.Portal>
        <M.Content
          align="end"
          sideOffset={8}
          className="z-50 max-h-[70vh] w-80 overflow-y-auto rounded-[var(--radius-ctl)] border border-line bg-surface p-1 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.35)]"
        >
          <p className="px-3 py-2 font-semibold">Уведомления</p>
          {!data?.items.length && <p className="px-3 pb-3 text-sm text-muted">Пока ничего нет.</p>}
          {data?.items.map((n) => (
            <M.Item key={n.id} asChild>
              <Link
                href={n.payload.bookingId ? `/bookings/${n.payload.bookingId}` : '/bookings'}
                className={cn(
                  'grid gap-0.5 rounded-[10px] px-3 py-2 outline-none data-highlighted:bg-surface-2',
                  !n.read && 'bg-accent-soft',
                )}
              >
                <span className="text-[15px] font-medium">{TEXT[n.type] ?? 'Уведомление'}</span>
                {n.payload.title && (
                  <span className="truncate text-sm text-muted">{n.payload.title}</span>
                )}
                <span className="text-xs text-muted">
                  {new Date(n.createdAt).toLocaleString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </Link>
            </M.Item>
          ))}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
