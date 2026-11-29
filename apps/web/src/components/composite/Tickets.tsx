'use client';

import { BOOKING_STATUS_META, formatMoney, type BookingStatus } from '@sharethings/shared';
import { ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Display';

/** Линия отрыва билета: пунктир и два полукруглых выреза цвета фона страницы. */
export function Perforation({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('relative -mx-6 my-5 border-t border-dashed border-line', className)}
    >
      <span className="absolute -top-3 -left-3 size-6 rounded-full border-r border-line bg-bg" />
      <span className="absolute -top-3 -right-3 size-6 rounded-full border-l border-line bg-bg" />
    </div>
  );
}

/* ---------- PriceTicket ---------- */

export type PriceBreakdown = {
  /** «3 дня», «5 часов» */
  periodLabel: string;
  rent: number;
  discount?: number;
  commission: number;
  deposit: number;
  total: number;
};

/** Липкая панель брони на карточке вещи. Расчёт приходит с сервера (этап 7). */
export function PriceTicket({
  pricePerDay,
  breakdown,
  dates,
  action,
  className,
}: {
  pricePerDay: number;
  breakdown?: PriceBreakdown;
  /** Поле выбора дат (DateRangePicker — этап 7). */
  dates?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <aside
      aria-label="Бронирование"
      className={cn('rounded-[var(--radius-card)] border border-line bg-surface p-6', className)}
    >
      <p className="flex items-baseline gap-1.5">
        <span className="font-mono text-2xl font-semibold">{formatMoney(pricePerDay)}</span>
        <span className="text-muted">/ сутки</span>
      </p>

      {dates && <div className="mt-4">{dates}</div>}

      {breakdown && (
        <>
          <Perforation />
          <dl className="grid gap-2 text-[15px]">
            <Row label={`Аренда, ${breakdown.periodLabel}`} value={formatMoney(breakdown.rent)} />
            {!!breakdown.discount && (
              <Row label="Скидка" value={`−${formatMoney(breakdown.discount)}`} tone="signal" />
            )}
            <Row label="Сервисный сбор" value={formatMoney(breakdown.commission)} />
            <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3 font-semibold">
              <dt>К оплате</dt>
              <dd className="font-mono text-lg">{formatMoney(breakdown.total)}</dd>
            </div>
            <Row
              label="Залог (холд, вернётся)"
              value={formatMoney(breakdown.deposit)}
              tone="muted"
            />
          </dl>
        </>
      )}

      <div className="mt-5">
        {action ?? (
          <Button className="w-full" size="lg">
            Забронировать
          </Button>
        )}
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-muted">
        <ShieldCheck size={16} aria-hidden /> Деньги списываются только после подтверждения
      </p>
    </aside>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'signal' | 'muted' }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="min-w-0 truncate text-muted">{label}</dt>
      <dd
        className={cn(
          'shrink-0 font-mono',
          tone === 'signal' && 'text-signal',
          tone === 'muted' && 'text-muted',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/* ---------- RentalTicket ---------- */

/** «Билет аренды» — фирменный элемент (PRD § 9): бронь, бот, OG-картинки. */
export function RentalTicket({
  number,
  title,
  status,
  dates,
  total,
  deposit,
  counterpart,
  qrValue,
  className,
}: {
  number: string;
  title: string;
  status: BookingStatus;
  dates: string;
  total: number;
  deposit: number;
  counterpart: string;
  qrValue: string;
  className?: string;
}) {
  const meta = BOOKING_STATUS_META[status];
  return (
    <article
      aria-label={`Билет аренды № ${number}`}
      className={cn(
        'relative rounded-[var(--radius-card)] border border-line bg-surface p-6',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted">Аренда № {number}</p>
          <h3 className="mt-1 font-display text-xl leading-tight font-bold wrap-anywhere">
            {title}
          </h3>
        </div>
        <Badge tone={meta.tone} className="shrink-0">
          {meta.label}
        </Badge>
      </div>

      <Perforation />

      <div className="flex gap-5">
        <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-3 font-mono text-sm">
          <Cell label="Даты" value={dates} />
          <Cell label="Итого" value={formatMoney(total)} />
          <Cell label="Залог" value={formatMoney(deposit)} />
          <Cell label="С кем" value={counterpart} />
        </dl>
        <div className="shrink-0 self-center rounded-xl bg-white p-2">
          <QRCodeSVG value={qrValue} size={76} level="M" aria-label="QR-код для передачи вещи" />
        </div>
      </div>
    </article>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted">{label}</dt>
      <dd className="mt-1 truncate" title={value}>
        {value}
      </dd>
    </div>
  );
}
