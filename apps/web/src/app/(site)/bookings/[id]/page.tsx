'use client';

import { BOOKING_STATUS_META, type BookingStatus } from '@sharethings/shared';
import { Check, Clock } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { RentalTicket } from '@/components/composite/Tickets';
import { Button } from '@/components/ui/Button';
import { Avatar, Skeleton } from '@/components/ui/Display';
import { toast } from '@/components/ui/Toaster';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { DealBlock } from '@/features/bookings/DealBlock';
import { PaymentBlock } from '@/features/bookings/PaymentBlock';
import { ReviewBlock } from '@/features/bookings/ReviewBlock';
import { formatRange, type Booking } from '@/features/bookings/types';
import { StartChatButton } from '@/features/chat/StartChatButton';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';

export default function BookingPage() {
  return <RequireAuth>{() => <BookingView />}</RequireAuth>;
}

/** Основной путь сделки для таймлайна (SPEC § 4.2). */
const PATH: BookingStatus[] = [
  'pending',
  'approved',
  'paid',
  'handed_over',
  'returned',
  'completed',
];

const ACTION_LABEL = {
  approve: 'Подтвердить',
  reject: 'Отклонить',
  cancel: 'Отменить бронь',
} as const;

/** Страница брони (TASKS 8.5): билет, таймлайн, действия текущего шага, таймер. */
function BookingView() {
  const { id } = useParams<{ id: string }>();
  const [b, setB] = useState<Booking | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api<Booking>(`/bookings/${id}`)
        .then(setB)
        .catch(() => setMissing(true)),
    [id],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const act = async (action: keyof typeof ACTION_LABEL) => {
    setBusy(action);
    try {
      await api(`/bookings/${id}/${action}`, { method: 'POST', body: {} });
      toast.success(
        action === 'approve'
          ? 'Бронь подтверждена'
          : action === 'reject'
            ? 'Запрос отклонён'
            : 'Бронь отменена',
      );
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Не удалось выполнить действие');
    } finally {
      setBusy(null);
      void load();
    }
  };

  if (missing) return <p className="py-10 text-muted">Бронь не найдена.</p>;
  if (!b) return <Skeleton className="my-10 h-96 w-full" />;

  const reached = new Set(b.events?.map((e) => e.status));
  const offPath = !PATH.includes(b.status);
  const steps: BookingStatus[] = offPath ? [...PATH.filter((s) => reached.has(s)), b.status] : PATH;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid content-start gap-6">
        <div>
          <p className="text-sm text-muted">Аренда № {b.number}</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight wrap-anywhere">
            <Link href={`/items/${b.item.id}`} className="hover:underline">
              {b.item.title}
            </Link>
          </h1>
        </div>

        {b.expiresAt && (
          <Countdown until={b.expiresAt} status={b.status} role={b.role} onEnd={load} />
        )}

        <section
          aria-label="Ход сделки"
          className="rounded-[var(--radius-card)] border border-line p-6"
        >
          <ol className="grid gap-0">
            {steps.map((s, i) => {
              const ev = b.events?.find((e) => e.status === s);
              const current = s === b.status;
              const done = !!ev && !current;
              return (
                <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < steps.length - 1 && (
                    <span
                      aria-hidden
                      className={cn(
                        'absolute top-7 bottom-0 left-[13px] w-0.5',
                        done ? 'bg-accent' : 'bg-line',
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      'relative grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold',
                      done && 'border-accent bg-accent text-on-accent',
                      current && 'border-text bg-text text-bg',
                      !ev && 'border-line bg-surface text-muted',
                    )}
                  >
                    {done ? <Check size={14} aria-hidden /> : i + 1}
                  </span>
                  <div className={cn('pt-0.5', !ev && 'text-muted')}>
                    <p className="font-semibold">
                      {BOOKING_STATUS_META[s].label}
                      {current && <span className="sr-only"> — текущий шаг</span>}
                    </p>
                    {ev && (
                      <p className="text-sm text-muted">
                        {new Date(ev.at).toLocaleString('ru-RU', {
                          day: 'numeric',
                          month: 'long',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {ev.payload?.reason && ` · ${ev.payload.reason}`}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {b.message && (
          <section className="rounded-[var(--radius-card)] border border-line p-6">
            <p className="flex items-center gap-3">
              <Avatar name={b.renter.name} src={b.renter.avatarUrl ?? undefined} size="sm" />
              <span className="font-semibold">{b.renter.name}</span>
            </p>
            <p className="mt-3 wrap-anywhere">{b.message}</p>
          </section>
        )}
      </div>

      <aside className="grid content-start gap-4">
        <RentalTicket
          number={b.number}
          title={b.item.title}
          status={b.status}
          dates={formatRange(b)}
          total={b.total}
          deposit={b.deposit}
          counterpart={b.counterpart.name}
          qrValue={`sharethings:booking:${b.id}`}
        />
        <PaymentBlock booking={b} onChange={load} />
        <DealBlock booking={b} onChange={load} />
        <ReviewBlock booking={b} onChange={load} />
        <StartChatButton target={{ bookingId: b.id }} label={`Чат с ${b.counterpart.name}`} />
        {b.actions.length > 0 && (
          <div className="grid gap-2">
            {b.actions.map((a) => (
              <Button
                key={a}
                size="lg"
                variant={a === 'approve' ? 'primary' : 'secondary'}
                loading={busy === a}
                disabled={!!busy}
                onClick={() => act(a)}
              >
                {ACTION_LABEL[a]}
              </Button>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}

/** Таймер ответа владельца или оплаты. По нулю перезагружает бронь (cron её закроет). */
function Countdown({
  until,
  status,
  role,
  onEnd,
}: {
  until: string;
  status: BookingStatus;
  role: Booking['role'];
  onEnd: () => void;
}) {
  const end = new Date(until).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, end - now);
  useEffect(() => {
    if (left === 0) {
      const t = setTimeout(onEnd, 61_000);
      return () => clearTimeout(t);
    }
  }, [left, onEnd]);

  const h = Math.floor(left / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  const s = Math.floor((left % 60_000) / 1000);
  const label =
    status === 'returned'
      ? 'Претензии принимаются ещё'
      : status === 'pending'
        ? role === 'owner'
          ? 'Ответьте на запрос'
          : 'Владелец ответит'
        : role === 'renter'
          ? 'Оплатите бронь'
          : 'Арендатор оплатит';

  return (
    <p className="flex items-center gap-3 rounded-[var(--radius-ctl)] bg-accent-soft px-4 py-3 text-accent-text">
      <Clock size={18} aria-hidden />
      <span>
        {label}
        {status === 'returned' ? ' ' : ' в течение '}
        <time className="font-mono font-semibold tabular-nums" role="timer">
          {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
        </time>
      </span>
    </p>
  );
}
