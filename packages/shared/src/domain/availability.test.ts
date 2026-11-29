import { describe, expect, it } from 'vitest';
import { busyDays, isRangeFree, overlaps } from './availability';

const r = (a: string, b: string) => ({ start: new Date(a), end: new Date(b) });

describe('overlaps', () => {
  it('стык не пересечение', () => {
    expect(overlaps(r('2026-12-01', '2026-12-03'), r('2026-12-03', '2026-12-05'))).toBe(false);
  });
  it('частичное пересечение', () => {
    expect(overlaps(r('2026-12-01', '2026-12-04'), r('2026-12-03', '2026-12-05'))).toBe(true);
  });
  it('вложенный интервал', () => {
    expect(overlaps(r('2026-12-01', '2026-12-10'), r('2026-12-03', '2026-12-04'))).toBe(true);
  });
});

describe('isRangeFree', () => {
  const want = r('2026-12-10', '2026-12-12');
  it('пусто — свободно', () => expect(isRangeFree(want, [], [])).toBe(true));
  it('блокировка владельца занимает', () => {
    expect(isRangeFree(want, [r('2026-12-11', '2026-12-13')], [])).toBe(false);
  });
  it('pending не занимает', () => {
    expect(isRangeFree(want, [], [{ ...want, status: 'pending' }])).toBe(true);
  });
  it.each(['approved', 'paid', 'handed_over'] as const)('%s занимает', (status) => {
    expect(isRangeFree(want, [], [{ ...want, status }])).toBe(false);
  });
  it.each(['cancelled', 'completed', 'expired', 'rejected', 'returned'] as const)(
    '%s не занимает',
    (status) => {
      expect(isRangeFree(want, [], [{ ...want, status }])).toBe(true);
    },
  );
  it('пустой интервал недопустим', () => {
    expect(isRangeFree(r('2026-12-10', '2026-12-10'), [], [])).toBe(false);
  });
});

describe('busyDays', () => {
  it('отмечает дни брони и блокировки в декабре', () => {
    const days = busyDays(
      { year: 2026, month: 12 },
      [r('2026-12-31T00:00:00Z', '2027-01-02T00:00:00Z')],
      [{ ...r('2026-12-10T10:00:00Z', '2026-12-12T10:00:00Z'), status: 'paid' }],
    );
    expect([...days].sort()).toEqual(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-31']);
  });
});
