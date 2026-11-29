'use client';

import { OwnerCabinetView, type Cal, type Owner } from '@/features/cabinet/OwnerCabinet';

const LONG =
  'Очень длинное название вещи, которое не помещается в одну строку и должно обрезаться '.repeat(4);
const MONTHS = Array.from({ length: 12 }, (_, i) => ({
  month: new Date(Date.UTC(2026, 11 - i, 1)).toISOString().slice(0, 7),
  incomeKopecks: 99_999_999_999_999,
}));

/** Экстремальные данные: огромные суммы, 100 %, нет рейтинга, 30 вещей, длинные имена, 60 броней. */
const WORST: Owner = {
  kpi: {
    incomeMonthKopecks: 99_999_999_999_999,
    occupancyPct: 100,
    ratingAvg: null,
    ratingCount: 0,
    activeItems: 999,
    responseMinutes: 100_000,
  },
  byMonth: MONTHS,
  byItem: Array.from({ length: 30 }, (_, i) => ({
    itemId: `x${i}`,
    title: LONG,
    incomeKopecks: 99_999_999_999_999 - i,
    bookings: 10_000 + i,
  })),
  requests: Array.from({ length: 20 }, (_, i) => ({
    id: `r${i}`,
    number: i,
    itemTitle: LONG,
    renterName: 'А'.repeat(80),
    startAt: '2026-12-01T00:00:00Z',
    endAt: '2026-12-03T00:00:00Z',
    totalKopecks: 99_999_999_999_999,
  })),
};

const CAL: Cal[] = Array.from({ length: 60 }, (_, i) => ({
  id: `c${i}`,
  number: i,
  status: 'handed_over',
  itemTitle: LONG,
  startAt: '2026-12-01T00:00:00Z',
  endAt: '2026-12-03T00:00:00Z',
}));

export function BreakOwner() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4">
      <OwnerCabinetView data={WORST} cal={CAL} onDecide={() => undefined} />
    </div>
  );
}
