import { describe, expect, it } from 'vitest';
import { BOOST, nextBoostAt } from './premium';

describe('поднятие объявления (16.4)', () => {
  const now = new Date('2026-11-28T12:00:00Z');

  it('ни разу не поднимали — можно сейчас', () => {
    expect(nextBoostAt(null, now)).toBeNull();
  });

  it('подняли вчера — следующее через 6 дней', () => {
    const started = new Date(now.getTime() - 24 * 3_600_000);
    const until = new Date(started.getTime() + BOOST.durationMs);
    expect(nextBoostAt(until, now)?.toISOString()).toBe('2026-12-04T12:00:00.000Z');
  });

  it('прошла неделя — можно снова', () => {
    const started = new Date(now.getTime() - BOOST.cooldownMs);
    expect(nextBoostAt(new Date(started.getTime() + BOOST.durationMs), now)).toBeNull();
  });
});
