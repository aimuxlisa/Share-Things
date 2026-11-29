/** Уровни доверия по шкале 0–100 (SPEC § 4.4). */
export const TRUST_LEVELS = [
  { min: 80, id: 'superhost', label: 'Супер-хост' },
  { min: 40, id: 'reliable', label: 'Надёжный' },
  { min: 0, id: 'newcomer', label: 'Новичок' },
] as const;

export type TrustLevel = (typeof TRUST_LEVELS)[number];

export function clampTrust(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, Math.round(score)));
}

export function trustLevel(score: number): TrustLevel {
  const s = clampTrust(score);
  return TRUST_LEVELS.find((l) => s >= l.min) ?? TRUST_LEVELS[2];
}

export type TrustInput = {
  /** Средняя оценка 0–5; 0 — нет отзывов. */
  avgRating: number;
  dealsCount: number;
  /** Доля вовремя возвращённых, 0–1. */
  onTimeReturnRate: number;
  /** Доля сделок со спором, 0–1. */
  disputeRate: number;
};

/**
 * trust = 50·rating/5 + 20·min(deals, 50)/50 + 20·onTime + 10·(1 − disputes).
 * У нового пользователя без сделок нет ни возвратов, ни споров —
 * эти части не начисляются, иначе новичок сразу получал бы 30 баллов.
 */
export function trustScore({
  avgRating,
  dealsCount,
  onTimeReturnRate,
  disputeRate,
}: TrustInput): number {
  if (dealsCount <= 0) return 0;
  const share = (x: number) => Math.min(1, Math.max(0, x));
  const score =
    50 * share(avgRating / 5) +
    20 * share(dealsCount / 50) +
    20 * share(onTimeReturnRate) +
    10 * (1 - share(disputeRate));
  return clampTrust(score);
}
