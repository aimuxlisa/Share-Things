import { BLOCKING_STATUSES } from './bookingMachine';
import type { BookingStatus } from './bookingStatus';

/** Полуинтервал [start, end): конец одного может совпадать с началом другого. */
export type Range = { start: Date; end: Date };

export function overlaps(a: Range, b: Range): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Свободна ли вещь (SPEC § 4.3). pending не занимает даты — владелец увидит
 * несколько запросов и выберет. Окончательную гарантию даёт exclusion constraint в БД.
 */
export function isRangeFree(
  range: Range,
  blocks: Range[],
  bookings: (Range & { status: BookingStatus })[],
): boolean {
  if (!(range.end > range.start)) return false;
  if (blocks.some((b) => overlaps(range, b))) return false;
  return !bookings.some((b) => BLOCKING_STATUSES.includes(b.status) && overlaps(range, b));
}

/**
 * Занятые дни месяца для календаря: ключи YYYY-MM-DD (UTC).
 * День занят, если пересекается с блокировкой или занимающей бронью.
 */
export function busyDays(
  month: { year: number; month: number },
  blocks: Range[],
  bookings: (Range & { status: BookingStatus })[],
): Set<string> {
  const busy = new Set<string>();
  const taken = [...blocks, ...bookings.filter((b) => BLOCKING_STATUSES.includes(b.status))];
  const days = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  for (let d = 1; d <= days; d++) {
    const day = {
      start: new Date(Date.UTC(month.year, month.month - 1, d)),
      end: new Date(Date.UTC(month.year, month.month - 1, d + 1)),
    };
    if (taken.some((r) => overlaps(day, r))) busy.add(day.start.toISOString().slice(0, 10));
  }
  return busy;
}
