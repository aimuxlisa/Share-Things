'use client';

import { BOOKING_STATUS_META } from '@sharethings/shared';
import { ArrowLeft, Check, CheckCheck, ImagePlus, SendHorizontal, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Avatar, Badge, Skeleton } from '@/components/ui/Display';
import { toast } from '@/components/ui/Toaster';
import { uploadPhoto } from '@/features/bookings/uploadPhoto';
import { ReportButton } from '@/features/item/ItemClient';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { getSocket } from './socket';
import type { Message, Thread } from './types';

const TYPING_MS = 3000;

const hm = (iso: string) =>
  new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

/**
 * Тред (TASKS 11.2–11.4): реальное время через Socket.IO, отправка через REST,
 * «печатает», галочки прочтения, фото, подгрузка истории по 50.
 */
export function ChatThread({ id }: { id: string }) {
  const [t, setT] = useState<Thread | null>(null);
  const [missing, setMissing] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [older, setOlder] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const stick = useRef(true); // пользователь внизу — новое сообщение прокручивает
  const lastTyping = useRef(0);

  const markRead = useCallback(() => {
    void api(`/conversations/${id}/read`, { method: 'POST' }).catch(() => undefined);
  }, [id]);

  useEffect(() => {
    let alive = true;
    api<Thread>(`/conversations/${id}`)
      .then((d) => {
        if (!alive) return;
        setT(d);
        markRead();
      })
      .catch(() => alive && setMissing(true));

    const s = getSocket();
    const join = () => s.emit('join', id);
    join();
    s.on('connect', join); // после переподключения комнаты теряются
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    const onNew = (m: Message) => {
      if (m.conversationId !== id) return;
      setT((cur) =>
        cur && !cur.messages.some((x) => x.id === m.id)
          ? { ...cur, messages: [...cur.messages, m] }
          : cur,
      );
      setTyping(false);
      if (document.visibilityState === 'visible') markRead();
    };
    const onRead = (e: { conversationId: string; userId: string; at: string }) => {
      if (e.conversationId !== id) return;
      setT((cur) => (cur && e.userId !== cur.me ? { ...cur, counterpartReadAt: e.at } : cur));
    };
    const onTyping = (e: { conversationId: string }) => {
      if (e.conversationId !== id) return;
      setTyping(true);
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => setTyping(false), TYPING_MS);
    };
    s.on('message:new', onNew);
    s.on('message:read', onRead);
    s.on('typing', onTyping);
    return () => {
      alive = false;
      clearTimeout(typingTimer);
      s.emit('leave', id);
      s.off('connect', join);
      s.off('message:new', onNew);
      s.off('message:read', onRead);
      s.off('typing', onTyping);
    };
  }, [id, markRead]);

  const count = t?.messages.length ?? 0;
  useLayoutEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [count, typing]);

  const loadOlder = async () => {
    if (!t?.messages[0]) return;
    const el = list.current;
    const from = el ? el.scrollHeight - el.scrollTop : 0;
    setOlder(true);
    try {
      const d = await api<Thread>(
        `/conversations/${id}?before=${encodeURIComponent(t.messages[0].createdAt)}`,
      );
      stick.current = false;
      setT((cur) =>
        cur ? { ...cur, hasMore: d.hasMore, messages: [...d.messages, ...cur.messages] } : cur,
      );
      // Сохраняем позицию чтения после вставки сверху.
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - from;
      });
    } finally {
      setOlder(false);
    }
  };

  const send = async () => {
    if (!text.trim() && !photos.length) return;
    setSending(true);
    stick.current = true;
    try {
      const m = await api<Message>(`/conversations/${id}/messages`, {
        method: 'POST',
        body: { text, attachments: photos },
      });
      setT((cur) =>
        cur && !cur.messages.some((x) => x.id === m.id)
          ? { ...cur, messages: [...cur.messages, m] }
          : cur,
      );
      setText('');
      setPhotos([]);
      if (m.flagged) toast.warning('Контакты скрыты: до оплаты брони общайтесь в чате ShareThings');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Сообщение не отправлено');
    } finally {
      setSending(false);
    }
  };

  const onType = (v: string) => {
    setText(v);
    const now = Date.now();
    if (now - lastTyping.current > TYPING_MS / 2) {
      lastTyping.current = now;
      getSocket().emit('typing', id);
    }
  };

  const attach = async (files: FileList | null) => {
    const list = [...(files ?? [])].slice(0, 4 - photos.length);
    if (!list.length) return;
    setUploading(true);
    try {
      const urls = await Promise.all(list.map(uploadPhoto));
      setPhotos((p) => [...p, ...urls]);
    } catch {
      toast.error('Фото не загрузилось');
    } finally {
      setUploading(false);
    }
  };

  if (missing) return <p className="p-6 text-muted">Диалог не найден.</p>;
  if (!t) return <Skeleton className="m-4 h-[60vh]" />;

  const readAt = t.counterpartReadAt ? new Date(t.counterpartReadAt).getTime() : 0;

  return (
    <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto]">
      <header className="flex items-center gap-3 border-b border-line p-3">
        <Link href="/chat" aria-label="К списку диалогов" className="rounded-full p-1 lg:hidden">
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <Avatar name={t.counterpart?.name ?? '?'} src={t.counterpart?.avatarUrl ?? undefined} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{t.counterpart?.name ?? 'Удалён'}</p>
          <p className="truncate text-xs text-muted" aria-live="polite">
            {typing ? (
              'печатает…'
            ) : t.booking ? (
              <Link href={`/bookings/${t.booking.id}`} className="hover:underline">
                Аренда № {t.booking.number} · {BOOKING_STATUS_META[t.booking.status].label}
              </Link>
            ) : (
              t.item && (
                <Link href={`/items/${t.item.id}`} className="hover:underline">
                  {t.item.title}
                </Link>
              )
            )}
          </p>
        </div>
        {t.counterpart && <ReportButton targetId={t.counterpart.id} targetType="user" compact />}
      </header>

      <div
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="overflow-y-auto overscroll-contain px-3 py-4"
        role="log"
        aria-label="Сообщения"
      >
        {t.hasMore && (
          <div className="mb-3 text-center">
            <Button variant="ghost" size="sm" loading={older} onClick={loadOlder}>
              Показать раньше
            </Button>
          </div>
        )}
        {!t.contactsOpen && (
          <p className="mx-auto mb-4 flex max-w-md items-start gap-2 rounded-[var(--radius-ctl)] bg-surface-2 p-3 text-xs text-muted">
            <ShieldAlert size={16} className="shrink-0" aria-hidden />
            До оплаты брони телефоны, почта и ссылки скрываются. Договаривайтесь и платите через
            ShareThings — так работают залог и защита сделки.
          </p>
        )}
        <ol className="grid gap-2">
          {t.messages.map((m) => {
            if (m.isSystem) {
              return (
                <li key={m.id} className="my-2 text-center">
                  <Badge>{m.text}</Badge>
                </li>
              );
            }
            const mine = m.senderId === t.me;
            const read = mine && new Date(m.createdAt).getTime() <= readAt;
            return (
              <li key={m.id} className={cn('group flex', mine ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[min(80%,36rem)] rounded-[18px] px-3.5 py-2',
                    mine ? 'rounded-br-md bg-accent text-on-accent' : 'rounded-bl-md bg-surface-2',
                  )}
                >
                  {m.attachments.length > 0 && (
                    <div className="mb-1 grid grid-cols-2 gap-1">
                      {m.attachments.map((u) => (
                        <a key={u} href={u} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element -- фото в чате */}
                          <img
                            src={u}
                            alt="Фото"
                            className="aspect-square w-full rounded-lg object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                  {m.text && (
                    <p className="text-[15px] whitespace-pre-wrap wrap-anywhere">{m.text}</p>
                  )}
                  <p
                    className={cn(
                      'mt-0.5 flex items-center justify-end gap-1 text-[11px]',
                      mine ? 'text-on-accent/80' : 'text-muted',
                    )}
                  >
                    {m.flagged && <span>контакты скрыты ·</span>}
                    {hm(m.createdAt)}
                    {mine &&
                      (read ? (
                        <CheckCheck size={14} aria-label="Прочитано" />
                      ) : (
                        <Check size={14} aria-label="Отправлено" />
                      ))}
                  </p>
                </div>
                {!mine && (
                  <span className="self-center opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <ReportButton targetId={m.id} targetType="message" compact />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <form
        className="grid gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        {photos.length > 0 && (
          <ul className="flex gap-2">
            {photos.map((u) => (
              <li key={u}>
                <button
                  type="button"
                  aria-label="Убрать фото"
                  onClick={() => setPhotos((p) => p.filter((x) => x !== u))}
                  className="block size-14 overflow-hidden rounded-lg border border-line"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- превью вложения */}
                  <img src={u} alt="" className="size-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end gap-2">
          <label
            className={cn(
              'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-surface-2',
              (uploading || photos.length >= 4) && 'pointer-events-none opacity-50',
            )}
          >
            <ImagePlus size={20} aria-hidden />
            <span className="sr-only">Прикрепить фото</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                void attach(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          <textarea
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder="Сообщение"
            aria-label="Сообщение"
            className="max-h-40 min-h-11 flex-1 resize-none rounded-[22px] border border-line bg-surface-2 px-4 py-2.5 text-base [field-sizing:content] outline-none focus:border-accent"
          />
          <Button
            type="submit"
            size="sm"
            aria-label="Отправить"
            className="size-11 shrink-0 rounded-full p-0"
            loading={sending}
            disabled={uploading || (!text.trim() && !photos.length)}
          >
            <SendHorizontal size={18} aria-hidden />
          </Button>
        </div>
      </form>
    </div>
  );
}
