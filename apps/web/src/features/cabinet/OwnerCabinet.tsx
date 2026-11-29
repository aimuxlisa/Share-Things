'use client';

import { OwnerFunnel } from './OwnerFunnel';
import { formatMoney } from '@sharethings/shared';
import { Inbox } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Display';
import { toast } from '@/components/ui/Toaster';
import { api, ApiError } from '@/lib/api';

export type Cal = {
  id: string;
  number: number;
  status: string;
  itemTitle: string;
  startAt: string;
  endAt: string;
};

export type Owner = {
  kpi: {
    incomeMonthKopecks: number;
    occupancyPct: number;
    ratingAvg: number | null;
    ratingCount: number;
    activeItems: number;
    responseMinutes: number | null;
  };
  byMonth: { month: string; incomeKopecks: number }[];
  byItem: { itemId: string; title: string; incomeKopecks: number; bookings: number }[];
  requests: {
    id: string;
    number: number;
    itemTitle: string;
    renterName: string;
    startAt: string;
    endAt: string;
    totalKopecks: number;
  }[];
};

/** Подписи оси: «1,5 млн сум», «750 тыс. сум» вместо длинных чисел. */
function axisRub(rub: number): string {
  const abs = Math.abs(rub);
  if (abs >= 1e9) return `${(rub / 1e9).toFixed(1)} млрд сум`;
  if (abs >= 1e6) return `${(rub / 1e6).toFixed(1)} млн сум`;
  if (abs >= 1e3) return `${Math.round(rub / 1e3)} тыс. сум`;
  return `${Math.round(rub)} сум`;
}

/** Склонение «аренда / аренды / аренд» (1, 2–4, 5+). */
function rentalsWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'аренда';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'аренды';
  return 'аренд';
}

/** Время ответа: «42 мин» или «3 ч 5 мин». */
function formatResponse(min: number): string {
  if (min < 60) return `${min} мин`;
  if (min < 1440) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h} ч ${m} мин` : `${h} ч`;
  }
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  return h ? `${d} д ${h} ч` : `${d} д`;
}

const STATUS_RU: Record<string, string> = {
  pending: 'ждёт ответа',
  approved: 'подтверждена',
  paid: 'оплачена',
  handed_over: 'выдана',
};

const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
const monthFmt = new Intl.DateTimeFormat('ru-RU', { month: 'short' });

/** Кабинет владельца (TASKS 15.2–15.4): KPI, график дохода, доход по вещам, заявки в один клик. */
export function OwnerCabinet() {
  const [data, setData] = useState<Owner | null>(null);
  const [cal, setCal] = useState<Cal[]>([]);
  const load = useCallback(
    () =>
      Promise.all([
        api<Owner>('/cabinet/owner').then(setData),
        api<Cal[]>('/cabinet/owner/calendar?days=30').then(setCal),
      ]),
    [],
  );

  useEffect(() => {
    load().catch(() => toast.error('Не удалось загрузить кабинет'));
  }, [load]);

  const decide = async (id: string, action: 'approve' | 'reject') => {
    try {
      await api(`/bookings/${id}/${action}`, { method: 'POST', body: {} });
      toast.success(action === 'approve' ? 'Бронь подтверждена' : 'Бронь отклонена');
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Не получилось');
    }
  };

  if (!data) return <Skeleton className="my-10 h-96 w-full" />;
  return (
    <>
      <OwnerCabinetView data={data} cal={cal} onDecide={decide} />
      <OwnerFunnel />
    </>
  );
}

/** Презентация кабинета владельца: без сетевых запросов, чтобы её можно было проверить на тестовых данных. */
export function OwnerCabinetView({
  data,
  cal,
  onDecide,
}: {
  data: Owner;
  cal: Cal[];
  onDecide: (id: string, action: 'approve' | 'reject') => void | Promise<void>;
}) {
  const { kpi } = data;
  const chart = data.byMonth.map((m) => ({
    label: monthFmt.format(new Date(`${m.month}-01T00:00:00Z`)),
    income: m.incomeKopecks / 100,
  }));

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Кабинет владельца</h1>
          <p className="mt-2 text-muted">Доход, загрузка и заявки по вашим вещам</p>
        </div>
        <Link href="/owner/items" className="text-sm font-medium text-accent-text underline">
          Мои объявления
        </Link>
      </header>

      <section aria-label="Ключевые показатели" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Доход за месяц" value={formatMoney(kpi.incomeMonthKopecks)} wide />
        <Kpi label="Загрузка за месяц" value={`${kpi.occupancyPct} %`} />
        <Kpi
          label="Рейтинг"
          value={kpi.ratingAvg === null ? 'Нет отзывов' : `${kpi.ratingAvg} · ${kpi.ratingCount}`}
        />
        <Kpi label="Активных вещей" value={String(kpi.activeItems)} />
        <Kpi
          label="Время ответа"
          value={kpi.responseMinutes === null ? 'Нет данных' : formatResponse(kpi.responseMinutes)}
        />
      </section>

      <section className="grid min-w-0 gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-display text-xl font-bold">Доход по месяцам</h2>
        {chart.every((c) => c.income === 0) ? (
          <EmptyState icon={<Inbox size={24} aria-hidden />} title="Пока нет завершённых аренд" />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--text-2)" tickLine={false} />
                <YAxis
                  stroke="var(--text-2)"
                  tickLine={false}
                  width={104}
                  tickFormatter={axisRub}
                />
                <Tooltip
                  formatter={(v) => `${Number(v).toLocaleString('ru-RU')} сум`}
                  contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)' }}
                />
                <Bar dataKey="income" fill="var(--accent)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="grid min-w-0 gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-display text-xl font-bold">Календарь на 30 дней</h2>
        {cal.length === 0 ? (
          <EmptyState
            icon={<Inbox size={24} aria-hidden />}
            title="Броней на ближайшие 30 дней нет"
          />
        ) : (
          <ul className="grid min-w-0 gap-2 text-sm">
            {cal.map((c) => (
              <li
                key={c.id}
                className="flex min-w-0 justify-between gap-2 border-b border-line pb-2 last:border-0"
              >
                <span className="min-w-0 truncate">
                  {c.itemTitle} · № {c.number}
                </span>
                <span className="shrink-0 text-right text-muted">
                  {dateFmt.format(new Date(c.startAt))} – {dateFmt.format(new Date(c.endAt))} ·{' '}
                  {STATUS_RU[c.status] ?? c.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid min-w-0 gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-display text-xl font-bold">Доход по вещам</h2>
        {data.byItem.length === 0 ? (
          <EmptyState icon={<Inbox size={24} aria-hidden />} title="Нет данных" />
        ) : (
          <ul className="grid min-w-0 gap-2">
            {data.byItem.map((i) => (
              <li key={i.itemId} className="flex min-w-0 justify-between gap-4 text-sm">
                <span className="min-w-0 truncate">{i.title}</span>
                <span className="shrink-0 text-right text-muted">
                  {i.bookings} {rentalsWord(i.bookings)} · {formatMoney(i.incomeKopecks)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid min-w-0 gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-display text-xl font-bold">Заявки</h2>
        {data.requests.length === 0 ? (
          <EmptyState icon={<Inbox size={24} aria-hidden />} title="Новых заявок нет" />
        ) : (
          <ul className="grid gap-3">
            {data.requests.map((r) => (
              <li
                key={r.id}
                className="grid min-w-0 gap-2 rounded-xl border border-line bg-surface-2 p-4 text-sm sm:flex sm:items-center sm:justify-between"
              >
                <div className="grid min-w-0 gap-0.5 [overflow-wrap:anywhere]">
                  <span className="font-medium">
                    {r.itemTitle} · {r.renterName}
                  </span>
                  <span className="text-muted">
                    {dateFmt.format(new Date(r.startAt))} – {dateFmt.format(new Date(r.endAt))} ·{' '}
                    {formatMoney(r.totalKopecks)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => void onDecide(r.id, 'approve')}>
                    Подтвердить
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void onDecide(r.id, 'reject')}
                  >
                    Отклонить
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div
      className={`grid gap-1 rounded-2xl border border-line bg-surface p-4 ${wide ? 'col-span-2 lg:col-span-1' : ''}`}
    >
      <span className="text-xs text-muted">{label}</span>
      <span className="min-w-0 break-words font-display text-xl font-extrabold tabular-nums sm:text-2xl">
        {value}
      </span>
    </div>
  );
}
