import {
  BLOCKING_STATUSES,
  calculatePrice,
  isRangeFree,
  periodLabel,
  type PriceBreakdown,
  type Promo,
} from '@sharethings/shared';
import type { PrismaClient } from '../../generated/prisma/client';
import { notFound } from '../../lib/errors';
import { planOf } from '../../lib/plan';

const DAY_MS = 86_400_000;

export type QuoteInput = {
  itemId: string;
  range: { start: Date; end: Date };
  promoCode?: string;
};

export type Quote = {
  breakdown: PriceBreakdown;
  periodLabel: string;
  /** Можно ли бронировать: пустой список — да. */
  problems: string[];
  promo: { code: string; applied: boolean; message: string } | null;
  plan: 'free' | 'premium';
};

/**
 * Расчёт цены для конкретной вещи и дат (SPEC § 4.1). Одна функция для карточки
 * (POST /pricing/quote) и для создания брони (этап 8) — цена всегда считается на сервере.
 */
export async function quote(
  prisma: PrismaClient,
  input: QuoteInput,
  userId?: string,
): Promise<Quote> {
  const { start, end } = input.range;
  const item = await prisma.item.findUnique({
    where: { id: input.itemId },
    include: {
      blocks: { where: { startAt: { lt: end }, endAt: { gt: start } } },
      bookings: {
        where: {
          status: { in: [...BLOCKING_STATUSES] },
          startAt: { lt: end },
          endAt: { gt: start },
        },
        select: { startAt: true, endAt: true, status: true },
      },
    },
  });
  if (!item || item.status !== 'active') throw notFound('Объявление не найдено');

  const problems: string[] = [];
  if (userId === item.ownerId) problems.push('Это ваша вещь — бронировать её нельзя');
  if (start.getTime() < Date.now() - DAY_MS) problems.push('Дата начала уже прошла');

  const days = Math.ceil((end.getTime() - start.getTime()) / DAY_MS);
  if (days < item.minDays) problems.push(`Минимальный срок — ${item.minDays} сут.`);
  if (days > item.maxDays) problems.push(`Максимальный срок — ${item.maxDays} сут.`);

  const free = isRangeFree(
    input.range,
    item.blocks.map((b) => ({ start: b.startAt, end: b.endAt })),
    item.bookings.map((b) => ({ start: b.startAt, end: b.endAt, status: b.status })),
  );
  if (!free) problems.push('На эти даты вещь занята');

  let promo: Quote['promo'] = null;
  let promoValue: Promo | null = null;
  if (input.promoCode) {
    const p = await prisma.promoCode.findUnique({ where: { code: input.promoCode } });
    const now = new Date();
    const valid =
      p &&
      p.validFrom <= now &&
      (!p.validTo || p.validTo > now) &&
      (p.maxUses === null || p.used < p.maxUses);
    if (valid) {
      promoValue = p.percent !== null ? { percent: p.percent } : { amount: Number(p.amount) };
      promo = {
        code: p.code,
        applied: true,
        message: p.percent !== null ? `Скидка ${p.percent} %` : 'Скидка применена',
      };
    } else {
      promo = { code: input.promoCode, applied: false, message: 'Промокод не найден или истёк' };
    }
  }

  const plan = userId ? await planOf(prisma, userId) : 'free';
  const breakdown = calculatePrice(
    {
      pricePerHour: item.pricePerHour === null ? null : Number(item.pricePerHour),
      pricePerDay: Number(item.pricePerDay),
      weekDiscountPct: item.weekDiscountPct,
      monthDiscountPct: item.monthDiscountPct,
      deposit: item.deposit === null ? null : Number(item.deposit),
      estimatedValue: Number(item.estimatedValue),
    },
    input.range,
    { plan, promo: promoValue },
  );

  return {
    breakdown,
    periodLabel: periodLabel(breakdown.unitType, breakdown.units),
    problems,
    promo,
    plan,
  };
}
