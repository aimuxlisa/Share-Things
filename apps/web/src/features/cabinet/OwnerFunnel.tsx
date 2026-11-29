'use client';

import { Crown } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Display';
import { api, ApiError } from '@/lib/api';

type Funnel = {
  items: { itemId: string; title: string; views: number; requests: number; deals: number }[];
  weekdays: number[];
};

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '—');

/** Воронка «просмотры → запросы → сделки» и дни недели (TASKS 16.5). Без Premium — тизер. */
export function OwnerFunnel() {
  const [data, setData] = useState<Funnel | null | 'locked'>(null);

  useEffect(() => {
    api<Funnel>('/analytics/owner')
      .then(setData)
      .catch((e) => setData(e instanceof ApiError && e.status === 403 ? 'locked' : null));
  }, []);

  if (data === null) return <Skeleton className="mb-10 h-48 w-full" />;

  if (data === 'locked') {
    return (
      <section className="mb-10 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold">
            <Crown size={20} aria-hidden className="text-accent-text" /> Воронка по вещам
          </h2>
          <p className="mt-1 text-muted">
            Сколько людей смотрели, просили и брали каждую вещь, и в какие дни чаще арендуют.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link href="/premium">Открыть с Premium</Link>
        </Button>
      </section>
    );
  }

  const max = Math.max(1, ...data.weekdays);
  return (
    <section className="mb-10 grid grid-cols-[minmax(0,1fr)] gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-6">
      <h2 className="font-display text-xl font-bold">Воронка по вещам</h2>
      {data.items.length === 0 ? (
        <p className="text-muted">Пока нет объявлений.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 font-medium">Вещь</th>
                <th className="py-2 text-right font-medium">Просмотры</th>
                <th className="py-2 text-right font-medium">Запросы</th>
                <th className="py-2 text-right font-medium">Сделки</th>
                <th className="py-2 text-right font-medium">Конверсия</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {data.items.map((i) => (
                <tr key={i.itemId} className="border-t border-line">
                  <td className="max-w-[240px] truncate py-2 font-sans">{i.title}</td>
                  <td className="py-2 text-right">{i.views}</td>
                  <td className="py-2 text-right">{i.requests}</td>
                  <td className="py-2 text-right">{i.deals}</td>
                  <td className="py-2 text-right">{pct(i.deals, i.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div>
        <h3 className="mb-3 font-semibold">Когда начинаются аренды</h3>
        <ul className="flex h-32 items-end gap-2" aria-label="Сделки по дням недели">
          {data.weekdays.map((n, k) => (
            <li key={DAYS[k]} className="flex flex-1 flex-col items-center gap-1">
              <span className="font-mono text-xs text-muted">{n}</span>
              <span
                className="w-full rounded-t-md bg-accent"
                style={{ height: `${Math.max(4, (n / max) * 88)}px` }}
              />
              <span className="text-xs text-muted">{DAYS[k]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
