'use client';

import { formatMoney } from '@sharethings/shared';
import { Inbox } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, EmptyState, Skeleton } from '@/components/ui/Display';
import { toast } from '@/components/ui/Toaster';
import { api } from '@/lib/api';

type Payment = {
  id: string;
  kind: string;
  status: string;
  amountKopecks: number;
  createdAt: string;
  bookingId: string | null;
};

export type Renter = {
  reviewsToLeave: number;
  payments: Payment[];
  gamification: {
    level: string;
    nextLevelAt: number | null;
    completedRentals: number;
    savedKopecks: number;
  };
  activeRental: {
    id: string;
    number: number;
    itemTitle: string;
    endAt: string;
    secondsLeft: number;
  } | null;
  stats: { favorites: number; spentKopecks: number; depositHeldKopecks: number };
  bookings: {
    id: string;
    number: number;
    status: string;
    itemId: string;
    itemTitle: string;
    startAt: string;
    endAt: string;
    totalKopecks: number;
    depositKopecks: number;
  }[];
};

const STATUS: Record<string, string> = {
  pending: 'Ждёт ответа',
  approved: 'Подтверждена',
  paid: 'Оплачена',
  handed_over: 'Выдана',
  returned: 'Возвращена',
  completed: 'Завершена',
  disputed: 'Спор',
  rejected: 'Отклонена',
  cancelled: 'Отменена',
  expired: 'Истекла',
};

const PAYMENT_STATUS: Record<string, string> = {
  pending: 'в обработке',
  waiting_capture: 'ожидает списания',
  succeeded: 'оплачено',
  canceled: 'отменено',
  refunded: 'возвращено',
};

const dateFmt = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** Обратный отсчёт до конца аренды: пересчитывается раз в секунду от серверного времени. */
function countdown(seconds: number) {
  const d = Math.floor(seconds / 86_400);
  const h = Math.floor((seconds % 86_400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return d > 0 ? `${d} д ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** Кабинет арендатора (TASKS 15.1). */
export function RenterCabinet() {
  const [data, setData] = useState<Renter | null>(null);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    api<Renter>('/cabinet/renter')
      .then((d) => {
        setData(d);
        setLeft(d.activeRental?.secondsLeft ?? 0);
      })
      .catch(() => toast.error('Не удалось загрузить кабинет'));
  }, []);

  useEffect(() => {
    if (!left) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [left]);

  if (!data) return <Skeleton className="my-10 h-96 w-full" />;
  return <RenterCabinetView data={data} left={left} />;
}

/** Презентация кабинета арендатора без сетевых запросов (нужна для тестового экрана break-ui). */
export function RenterCabinetView({ data, left }: { data: Renter; left: number }) {
  const { activeRental: rental, stats } = data;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8 py-10">
      <header>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Мои аренды</h1>
        <p className="mt-2 text-muted">Активная аренда, брони, залог и платежи</p>
      </header>

      {rental ? (
        <section className="grid gap-2 rounded-2xl border border-line bg-surface p-5">
          <span className="text-xs text-muted">Сейчас в аренде · билет № {rental.number}</span>
          <span className="font-display text-xl font-bold">{rental.itemTitle}</span>
          <span
            className="min-w-0 break-words font-display text-xl font-extrabold tabular-nums sm:text-3xl"
            aria-live="off"
          >
            {left > 0 ? countdown(left) : 'Срок вышел'}
          </span>
          <span className="text-sm text-muted">
            Вернуть до {dateFmt.format(new Date(rental.endAt))}
          </span>
        </section>
      ) : null}

      <section
        aria-label="Уровень доверия"
        className="grid gap-2 rounded-2xl border border-line bg-surface p-5"
      >
        <span className="text-xs text-muted">Уровень доверия</span>
        <span className="font-display text-2xl font-extrabold">{data.gamification.level}</span>
        <span className="text-sm text-muted">
          Завершённых аренд: {data.gamification.completedRentals}
          {data.gamification.nextLevelAt !== null
            ? ` · до следующего уровня ${data.gamification.nextLevelAt - data.gamification.completedRentals}`
            : ' · высший уровень'}
        </span>
        <span className="text-sm">
          Сэкономлено по сравнению с покупкой: {formatMoney(data.gamification.savedKopecks)}
        </span>
        {data.reviewsToLeave > 0 ? (
          <span className="text-sm text-accent-text">
            Отзывов не оставлено: {data.reviewsToLeave}
          </span>
        ) : null}
      </section>

      <section aria-label="Показатели" className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Избранное" value={String(stats.favorites)} />
        <Stat label="Потрачено" value={formatMoney(stats.spentKopecks)} />
        <Stat label="Залог на руках у владельцев" value={formatMoney(stats.depositHeldKopecks)} />
        <Stat label="Броней всего" value={String(data.bookings.length)} />
      </section>

      <section className="grid min-w-0 gap-3">
        <h2 className="font-display text-xl font-bold">Платежи</h2>
        {data.payments.length === 0 ? (
          <EmptyState icon={<Inbox size={24} aria-hidden />} title="Платежей пока нет" />
        ) : (
          <ul className="grid min-w-0 gap-2 text-sm">
            {data.payments.map((p) => (
              <li
                key={p.id}
                className="flex min-w-0 justify-between gap-2 border-b border-line pb-2 last:border-0"
              >
                <span>{formatMoney(p.amountKopecks)}</span>
                <span className="text-muted">
                  {dateFmt.format(new Date(p.createdAt))} · {PAYMENT_STATUS[p.status] ?? p.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid min-w-0 gap-3">
        <h2 className="font-display text-xl font-bold">Брони</h2>
        {data.bookings.length === 0 ? (
          <EmptyState icon={<Inbox size={24} aria-hidden />} title="Броней пока нет" />
        ) : (
          <ul className="grid min-w-0 gap-2">
            {data.bookings.map((b) => (
              <li
                key={b.id}
                className="grid min-w-0 gap-1 rounded-xl border border-line bg-surface p-4 text-sm sm:flex sm:items-center sm:justify-between"
              >
                <div className="grid min-w-0 gap-0.5 [overflow-wrap:anywhere]">
                  <Link href={`/items/${b.itemId}`} className="font-medium hover:underline">
                    {b.itemTitle}
                  </Link>
                  <span className="text-muted">
                    {dateFmt.format(new Date(b.startAt))} – {dateFmt.format(new Date(b.endAt))} ·{' '}
                    {formatMoney(b.totalKopecks)}
                    {b.depositKopecks > 0 ? ` · залог ${formatMoney(b.depositKopecks)}` : ''}
                  </span>
                </div>
                <Badge>{STATUS[b.status] ?? b.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid min-w-0 gap-1 rounded-2xl border border-line bg-surface p-4">
      <span className="text-xs text-muted">{label}</span>
      <span className="min-w-0 break-words font-display text-xl font-extrabold tabular-nums sm:text-2xl">
        {value}
      </span>
    </div>
  );
}
