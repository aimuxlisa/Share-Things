'use client';

import { RenterCabinetView, type Renter } from '@/features/cabinet/RenterCabinet';

const LONG =
  'Очень длинное название вещи, которое не помещается в одну строку и должно обрезаться '.repeat(4);
const BIG = 99_999_999_999_999;

/** Экстремальные данные: огромные суммы, 999 отзывов, длинные названия, 50 броней, 20 платежей. */
const WORST: Renter = {
  activeRental: {
    id: 'a1',
    number: 999_999,
    itemTitle: LONG,
    endAt: '2099-12-31T00:00:00Z',
    secondsLeft: 999_999_999,
  },
  stats: { favorites: 99_999, spentKopecks: BIG, depositHeldKopecks: BIG },
  reviewsToLeave: 999,
  payments: Array.from({ length: 20 }, (_, i) => ({
    id: `p${i}`,
    kind: 'payment',
    status: 'waiting_capture',
    amountKopecks: BIG - i,
    createdAt: '2026-11-01T10:00:00Z',
    bookingId: `b${i}`,
  })),
  gamification: {
    level: 'Проверенный',
    nextLevelAt: null,
    completedRentals: 99_999,
    savedKopecks: BIG,
  },
  bookings: Array.from({ length: 50 }, (_, i) => ({
    id: `b${i}`,
    number: i,
    status: 'handed_over',
    itemId: `i${i}`,
    itemTitle: LONG,
    startAt: '2026-12-01T00:00:00Z',
    endAt: '2026-12-03T00:00:00Z',
    totalKopecks: BIG,
    depositKopecks: BIG,
  })),
};

export function BreakRenter() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4">
      <RenterCabinetView data={WORST} left={WORST.activeRental?.secondsLeft ?? 0} />
    </div>
  );
}
