import { describe, expect, it } from 'vitest';
import { clampTrust, trustLevel, trustScore } from './trust';

describe('trustLevel', () => {
  it.each([
    [0, 'newcomer'],
    [39, 'newcomer'],
    [40, 'reliable'],
    [79, 'reliable'],
    [80, 'superhost'],
    [100, 'superhost'],
  ])('%d → %s', (score, id) => {
    expect(trustLevel(score).id).toBe(id);
  });

  it('значения вне шкалы приводятся к 0–100', () => {
    expect(clampTrust(-5)).toBe(0);
    expect(clampTrust(250)).toBe(100);
    expect(clampTrust(Number.NaN)).toBe(0);
    expect(trustLevel(999).id).toBe('superhost');
  });
});

describe('trustScore', () => {
  it('новичок без сделок — 0', () => {
    expect(trustScore({ avgRating: 0, dealsCount: 0, onTimeReturnRate: 0, disputeRate: 0 })).toBe(
      0,
    );
  });
  it('идеальный опытный пользователь — 100', () => {
    expect(trustScore({ avgRating: 5, dealsCount: 50, onTimeReturnRate: 1, disputeRate: 0 })).toBe(
      100,
    );
  });
  it('4,8 ★, 10 сделок, 90 % вовремя, 10 % споров → 79', () => {
    // 48 + 4 + 18 + 9 = 79
    expect(
      trustScore({ avgRating: 4.8, dealsCount: 10, onTimeReturnRate: 0.9, disputeRate: 0.1 }),
    ).toBe(79);
  });
  it('больше 50 сделок не даёт больше 20 баллов за опыт', () => {
    const a = trustScore({ avgRating: 5, dealsCount: 50, onTimeReturnRate: 1, disputeRate: 0 });
    const b = trustScore({ avgRating: 5, dealsCount: 500, onTimeReturnRate: 1, disputeRate: 0 });
    expect(a).toBe(b);
  });
});
