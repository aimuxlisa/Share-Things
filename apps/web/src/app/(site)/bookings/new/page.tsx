'use client';

import { formatMoney, type PriceBreakdown } from '@sharethings/shared';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Perforation } from '@/components/composite/Tickets';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Display';
import { Field } from '@/components/ui/Field';
import { Textarea } from '@/components/ui/Input';
import { haptic } from '@/features/telegram/tma';
import { useMainButton } from '@/features/telegram/useMainButton';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { formatRange, type Booking } from '@/features/bookings/types';
import { api, ApiError } from '@/lib/api';

type Quote = { breakdown: PriceBreakdown; periodLabel: string; problems: string[] };
type ItemInfo = { title: string; instantBook: boolean };

export default function NewBookingPage() {
  return (
    <RequireAuth>
      {() => (
        <Suspense fallback={<Skeleton className="my-10 h-96 w-full" />}>
          <NewBooking />
        </Suspense>
      )}
    </RequireAuth>
  );
}

/** Подтверждение брони: повторный расчёт на сервере, сообщение владельцу, POST /bookings. */
function NewBooking() {
  const sp = useSearchParams();
  const router = useRouter();
  const itemId = sp.get('item') ?? '';
  const from = sp.get('from') ?? '';
  const to = sp.get('to') ?? '';
  const promo = sp.get('promo') ?? undefined;

  const [data, setData] = useState<{ item: ItemInfo; quote: Quote } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const range = { start: from, end: to };

  useEffect(() => {
    Promise.all([
      api<ItemInfo>(`/items/${itemId}`),
      api<Quote>('/pricing/quote', {
        method: 'POST',
        body: { itemId, range: { start: from, end: to }, ...(promo && { promoCode: promo }) },
      }),
    ])
      .then(([item, quote]) => setData({ item, quote }))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Не удалось загрузить бронь'));
  }, [itemId, from, to, promo]);

  const submit = async () => {
    setBusy(true);
    try {
      const b = await api<Booking>('/bookings', {
        method: 'POST',
        body: { itemId, range, promoCode: promo, message: message.trim() || undefined },
      });
      haptic('success');
      router.replace(`/bookings/${b.id}`);
    } catch (e) {
      haptic('error');
      setError(e instanceof ApiError ? e.message : 'Не удалось создать бронь');
      setBusy(false);
    }
  };

  const inTelegram = useMainButton(
    data
      ? {
          text: data.item.instantBook ? 'Подтвердить бронь' : 'Отправить запрос',
          onClick: () => void submit(),
          disabled: data.quote.problems.length > 0,
          loading: busy,
        }
      : null,
  );

  if (error && !data) {
    return (
      <EmptyState
        className="my-10"
        icon={<ShieldCheck size={26} aria-hidden />}
        title="Бронь не получилась"
        text={error}
        action={
          <Button asChild variant="secondary">
            <Link href={itemId ? `/items/${itemId}` : '/catalog'}>Вернуться</Link>
          </Button>
        }
      />
    );
  }
  if (!data) return <Skeleton className="my-10 h-96 w-full" />;
  const { item, quote } = data;
  const b = quote.breakdown;
  const blocked = quote.problems.length > 0;

  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)] gap-6 py-10">
      <Link
        href={`/items/${itemId}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-text"
      >
        <ArrowLeft size={16} aria-hidden /> К объявлению
      </Link>
      <h1 className="font-display text-4xl font-extrabold tracking-tight">
        {item.instantBook ? 'Бронирование' : 'Запрос владельцу'}
      </h1>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-6">
        <p className="text-sm text-muted">{formatRange({ startAt: from, endAt: to })}</p>
        <h2 className="mt-1 font-display text-xl font-bold wrap-anywhere">{item.title}</h2>
        <Perforation />
        <dl className="grid gap-2 text-[15px]">
          <Row label={`Аренда, ${quote.periodLabel}`} value={formatMoney(b.base)} />
          {b.discount + b.promoDiscount > 0 && (
            <Row label="Скидка" value={`−${formatMoney(b.discount + b.promoDiscount)}`} />
          )}
          <Row label="Сервисный сбор" value={formatMoney(b.commission)} />
          <Row label="К оплате" value={formatMoney(b.total)} strong />
          <Row label="Залог (холд, вернётся)" value={formatMoney(b.deposit)} />
        </dl>
      </section>

      {!item.instantBook && (
        <Field label="Сообщение владельцу" hint="Зачем вещь и когда удобно забрать">
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} />
        </Field>
      )}

      {(blocked || error) && (
        <ul role="alert" className="grid gap-1 text-sm text-danger">
          {[...quote.problems, ...(error ? [error] : [])].map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {!inTelegram && (
        <Button size="lg" loading={busy} disabled={blocked} onClick={submit}>
          {item.instantBook ? 'Подтвердить бронь' : 'Отправить запрос'}
        </Button>
      )}
      <p className="text-center text-sm text-muted">
        {item.instantBook
          ? 'Даты закрепятся за вами сразу. На оплату — 2 часа.'
          : 'Владелец ответит в течение 24 часов. Деньги списываются только после подтверждения.'}
      </p>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={
        strong
          ? 'mt-2 flex items-baseline justify-between border-t border-line pt-3 font-semibold'
          : 'flex items-baseline justify-between gap-4'
      }
    >
      <dt className={strong ? undefined : 'text-muted'}>{label}</dt>
      <dd className="font-mono">{value}</dd>
    </div>
  );
}
