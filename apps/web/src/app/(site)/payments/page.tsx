'use client';

import { formatMoney } from '@sharethings/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge, Skeleton } from '@/components/ui/Display';
import { RequireAuth } from '@/features/auth/RequireAuth';
import type { PayStatus } from '@/features/bookings/types';
import { api } from '@/lib/api';

type Ref = { id: string; number: string; title: string } | null;
type Row = { id: string; booking: Ref; what: string; status: string; amount: number; at: string };
type Data = {
  payments: {
    id: string;
    kind: string;
    status: PayStatus;
    amount: number;
    createdAt: string;
    booking: Ref;
  }[];
  payouts: {
    id: string;
    status: 'pending' | 'paid';
    amount: number;
    createdAt: string;
    booking: Ref;
  }[];
};

const PAY_LABEL: Record<PayStatus, string> = {
  pending: 'Ожидает',
  waiting_capture: 'Заморожен',
  succeeded: 'Оплачен',
  canceled: 'Отменён',
  refunded: 'Возвращён',
};

export default function PaymentsPage() {
  return <RequireAuth>{() => <Payments />}</RequireAuth>;
}

/** История платежей арендатора и журнал выплат владельца (TASKS 9.8). */
function Payments() {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => {
    api<Data>('/payments/me')
      .then(setData)
      .catch(() => setData({ payments: [], payouts: [] }));
  }, []);
  if (!data) return <Skeleton className="my-10 h-96 w-full" />;
  const due = data.payouts.filter((p) => p.status === 'pending').reduce((s, p) => s + p.amount, 0);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 py-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Платежи</h1>

      <section className="grid gap-3">
        <h2 className="font-display text-xl font-bold">Я платил</h2>
        {data.payments.length === 0 ? (
          <p className="text-muted">Платежей пока нет.</p>
        ) : (
          <Table
            rows={data.payments.map((p) => ({
              id: p.id,
              booking: p.booking,
              what: p.kind === 'deposit_hold' ? 'Залог (холд)' : 'Аренда',
              status: PAY_LABEL[p.status],
              amount: p.amount,
              at: p.createdAt,
            }))}
          />
        )}
      </section>

      <section className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Мне к выплате</h2>
          <p className="text-muted">
            Ожидает выплаты: <span className="font-mono text-text">{formatMoney(due)}</span>
          </p>
        </div>
        {data.payouts.length === 0 ? (
          <p className="text-muted">Выплат пока нет — они появятся после оплаченных броней.</p>
        ) : (
          <Table
            rows={data.payouts.map((p) => ({
              id: p.id,
              booking: p.booking,
              what: 'Аренда',
              status: p.status === 'paid' ? 'Выплачено' : 'К выплате',
              amount: p.amount,
              at: p.createdAt,
            }))}
          />
        )}
      </section>
    </div>
  );
}

function Table({ rows }: { rows: Row[] }) {
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] divide-y divide-line rounded-[var(--radius-card)] border border-line">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-4 p-4">
          <div className="min-w-0 flex-1">
            {r.booking ? (
              <Link
                href={`/bookings/${r.booking.id}`}
                className="block truncate font-semibold hover:underline"
              >
                {r.booking.title}
              </Link>
            ) : (
              <p className="font-semibold">Подписка</p>
            )}
            <p className="text-sm text-muted">
              {r.what}
              {r.booking && ` · № ${r.booking.number}`} ·{' '}
              {new Date(r.at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
            </p>
          </div>
          <div className="grid shrink-0 justify-items-end gap-1">
            <Badge>{r.status}</Badge>
            <span className="font-mono text-sm">{formatMoney(r.amount)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
