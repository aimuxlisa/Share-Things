'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Avatar, Skeleton } from '@/components/ui/Display';
import { useAuth } from '@/features/auth/AuthProvider';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { getSocket } from './socket';
import type { ConversationRow, Message } from './types';

const time = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
};

const preview = (m: Message | null) =>
  !m ? 'Нет сообщений' : m.text || (m.attachments.length ? 'Фото' : '');

/** Список диалогов (TASKS 11.2): новое сообщение поднимает диалог наверх. */
export function ConversationList() {
  const { id: active } = useParams<{ id?: string }>();
  const { user } = useAuth();
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const known = useRef(new Set<string>());
  useEffect(() => {
    known.current = new Set(rows?.map((c) => c.id));
  }, [rows]);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api<ConversationRow[]>('/conversations')
        .then((r) => alive && setRows(r))
        .catch(() => alive && setRows([]));
    void load();
    const s = getSocket();
    const onNew = (m: Message) => {
      if (!known.current.has(m.conversationId)) {
        void load(); // диалог появился впервые
        return;
      }
      setRows((list) => {
        const i = list?.findIndex((c) => c.id === m.conversationId) ?? -1;
        if (!list || i < 0) return list;
        const c = list[i]!;
        const mineOrOpen = m.conversationId === active || m.isSystem || m.senderId === user?.id;
        const next = {
          ...c,
          last: m,
          lastMessageAt: m.createdAt,
          unread: mineOrOpen ? c.unread : c.unread + 1,
        };
        return [next, ...list.filter((_, j) => j !== i)];
      });
    };
    s.on('message:new', onNew);
    return () => {
      alive = false;
      s.off('message:new', onNew);
    };
  }, [active, user?.id]);

  if (!rows) {
    return (
      <div className="grid gap-2 p-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="p-6 text-sm text-muted">
        Диалогов пока нет. Напишите владельцу со страницы вещи или из брони.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-1 p-2">
      {rows.map(({ unread: n, ...c }) => {
        // Открытый диалог прочитан.
        const unread = c.id === active ? 0 : n;
        return (
          <li key={c.id}>
            <Link
              href={`/chat/${c.id}`}
              aria-current={c.id === active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-[var(--radius-ctl)] p-3 transition-colors duration-150 hover:bg-surface-2',
                c.id === active && 'bg-surface-2',
              )}
            >
              <Avatar
                name={c.counterpart?.name ?? '?'}
                src={c.counterpart?.avatarUrl ?? undefined}
              />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2">
                  <span className="truncate font-semibold">{c.counterpart?.name ?? 'Удалён'}</span>
                  <span className="ml-auto shrink-0 text-xs text-muted">
                    {time(c.lastMessageAt)}
                  </span>
                </p>
                <p className="truncate text-xs text-muted">
                  {c.booking ? `Аренда № ${c.booking.number}` : c.item?.title}
                </p>
                <p className="flex items-center gap-2">
                  <span className={cn('truncate text-sm', unread ? 'font-semibold' : 'text-muted')}>
                    {preview(c.last)}
                  </span>
                  {unread > 0 && (
                    <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-on-accent">
                      {unread > 99 ? '99+' : unread}
                      <span className="sr-only"> непрочитанных</span>
                    </span>
                  )}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
