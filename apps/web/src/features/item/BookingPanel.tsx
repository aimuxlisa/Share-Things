'use client';

import type { PriceBreakdown as Breakdown } from '@sharethings/shared';
import { Tag } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PriceTicket } from '@/components/composite/Tickets';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/features/auth/AuthProvider';
import { useMainButton } from '@/features/telegram/useMainButton';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { DateRangePicker, type DayRange } from './DateRangePicker';

type Quote = {
  breakdown: Breakdown;
  periodLabel: string;
  problems: string[];
  promo: { code: string; applied: boolean; message: string } | null;
  plan: 'free' | 'premium';
};

type QuoteState = { key: string; quote?: Quote; error?: string };

/**
 * Панель брони (TASKS 7.2): даты → расчёт на сервере (POST /pricing/quote) → кнопка.
 * Цену клиент не считает сам: то же значение получит бронь (этап 8).
 */
export function BookingPanel({
  itemId,
  ownerId,
  pricePerDay,
  instantBook,
}: {
  itemId: string;
  ownerId: string;
  pricePerDay: number;
  instantBook: boolean;
}) {
  const { status, user } = useAuth();
  const [range, setRange] = useState<DayRange | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<string | null>(null);
  const [state, setState] = useState<QuoteState | null>(null);

  const key = range ? `${range.start}|${range.end}|${promo ?? ''}|${status}` : null;

  useEffect(() => {
    if (!range || !key) return;
    let alive = true;
    api<Quote>('/pricing/quote', {
      method: 'POST',
      body: { itemId, range, ...(promo && { promoCode: promo }) },
    })
      .then((quote) => alive && setState({ key, quote }))
      .catch(
        (e) =>
          alive &&
          setState({
            key,
            error: e instanceof ApiError ? e.message : 'Не удалось рассчитать цену',
          }),
      );
    return () => {
      alive = false;
    };
  }, [itemId, range, promo, key]);

  const current = state?.key === key ? state : null;
  const q = current?.quote;
  const loading = !!key && !current;
  const isOwner = user?.id === ownerId;
  const router = useRouter();
  const ready = status === 'authenticated' && !isOwner && !!range && !!q && !q.problems.length;
  // Mini App: «Забронировать» в нижней кнопке Telegram (TASKS 12.4).
  useMainButton(
    status === 'authenticated' && !isOwner
      ? {
          text: !range ? 'Выберите даты' : instantBook ? 'Забронировать сразу' : 'Отправить запрос',
          disabled: !ready,
          loading,
          onClick: () =>
            range &&
            router.push(
              `/bookings/new?item=${itemId}&from=${range.start}&to=${range.end}${promo ? `&promo=${promo}` : ''}`,
            ),
        }
      : null,
  );

  const action = (() => {
    if (isOwner) {
      return (
        <Button asChild variant="secondary" size="lg" className="w-full">
          <Link href={`/items/${itemId}/edit`}>Изменить объявление</Link>
        </Button>
      );
    }
    if (status !== 'authenticated') {
      return (
        <Button asChild size="lg" className="w-full">
          <Link href={`/auth?next=${encodeURIComponent(`/items/${itemId}`)}`}>
            Войти и забронировать
          </Link>
        </Button>
      );
    }
    const blocked = !range || loading || !q || q.problems.length > 0;
    const href = range
      ? `/bookings/new?item=${itemId}&from=${range.start}&to=${range.end}${promo ? `&promo=${promo}` : ''}`
      : '#';
    return blocked ? (
      <Button size="lg" className="w-full" disabled loading={loading}>
        {range ? 'Забронировать' : 'Выберите даты'}
      </Button>
    ) : (
      <Button asChild size="lg" className="w-full">
        <Link href={href}>{instantBook ? 'Забронировать сразу' : 'Отправить запрос'}</Link>
      </Button>
    );
  })();

  return (
    <PriceTicket
      pricePerDay={pricePerDay}
      breakdown={
        q
          ? {
              periodLabel: q.periodLabel,
              rent: q.breakdown.base,
              discount: q.breakdown.discount + q.breakdown.promoDiscount,
              commission: q.breakdown.commission,
              deposit: q.breakdown.deposit,
              total: q.breakdown.total,
            }
          : undefined
      }
      dates={
        <div className="grid gap-4">
          <DateRangePicker itemId={itemId} value={range} onChange={setRange} />
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const code = promoInput.trim().toUpperCase();
              setPromo(code || null);
            }}
          >
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Промокод</span>
              <Tag
                size={16}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Промокод"
                maxLength={24}
                className="h-10 w-full rounded-full border border-line bg-surface-2 pr-3 pl-9 font-mono text-sm uppercase placeholder:font-sans placeholder:normal-case placeholder:text-muted focus-visible:border-accent"
              />
            </label>
            <Button type="submit" variant="secondary" size="sm" className="h-10">
              Применить
            </Button>
          </form>
          {q?.promo && (
            <p className={cn('text-sm', q.promo.applied ? 'text-signal' : 'text-danger')}>
              {q.promo.code}: {q.promo.message}
            </p>
          )}
          {current?.error && (
            <p role="alert" className="text-sm text-danger">
              {current.error}
            </p>
          )}
          {q && q.problems.length > 0 && (
            <ul role="alert" className="grid gap-1 text-sm text-danger">
              {q.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {q?.plan === 'premium' && (
            <p className="text-sm text-muted">Premium: сервисный сбор 5 % вместо 10 %</p>
          )}
        </div>
      }
      action={action}
    />
  );
}
