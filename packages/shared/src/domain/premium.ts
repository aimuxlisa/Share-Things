import { z } from 'zod';

/** Тарифы Premium (PRD § 6.8, D-37). Цены — демо-значения в копейках (D-18). */
export const PREMIUM_PLANS = {
  premium_month: { title: 'Месяц', price: 4_900_000, days: 30 },
  premium_year: { title: 'Год', price: 49_000_000, days: 365 },
} as const;

export type PremiumPlanId = keyof typeof PREMIUM_PLANS;

export const PREMIUM_PLAN_IDS = Object.keys(PREMIUM_PLANS) as [PremiumPlanId, ...PremiumPlanId[]];

export const subscribeSchema = z.object({ plan: z.enum(PREMIUM_PLAN_IDS) });

/** Запросов к ИИ в день (PRD § 6.9). */
export const AI_DAILY_LIMIT = { free: 20, premium: 200 } as const;

/** Поднятие объявления (TASKS 16.4): вещь сутки выше в выдаче, повтор — через 7 дней после начала. */
export const BOOST = { durationMs: 24 * 3_600_000, cooldownMs: 7 * 24 * 3_600_000 } as const;

/** Когда можно поднять снова: null — можно сейчас. `boostedUntil` хранит конец последнего поднятия. */
export function nextBoostAt(boostedUntil: Date | null, now = new Date()): Date | null {
  if (!boostedUntil) return null;
  const next = new Date(boostedUntil.getTime() - BOOST.durationMs + BOOST.cooldownMs);
  return next.getTime() > now.getTime() ? next : null;
}
