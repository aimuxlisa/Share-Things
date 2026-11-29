import { COMMISSION_PERCENT } from '../config';

/** Доля оценочной стоимости, если владелец не задал залог (D-17). */
export const DEFAULT_DEPOSIT_PERCENT = 30;

const HOUR_MS = 3_600_000;

export type Plan = keyof typeof COMMISSION_PERCENT;

export type PricingItem = {
  /** Все суммы — целые копейки (D-18). */
  pricePerHour?: number | null;
  pricePerDay: number;
  weekDiscountPct: number;
  monthDiscountPct: number;
  deposit?: number | null;
  estimatedValue: number;
};

export type Promo = { percent: number } | { amount: number };

export type PriceBreakdown = {
  unitType: 'hour' | 'day';
  units: number;
  /** Без скидок. */
  base: number;
  /** Скидка за неделю/месяц. */
  discount: number;
  promoDiscount: number;
  /** Аренда после скидок — уходит владельцу. */
  rent: number;
  /** Сервисный сбор платформы — платит арендатор. */
  commission: number;
  /** К оплате сейчас: rent + commission. */
  total: number;
  /** Холд на карте, отдельно от total. */
  deposit: number;
};

export class PricingError extends Error {}

/**
 * Расчёт стоимости аренды (SPEC § 4.1). Единственная реализация:
 * её вызывают и сайт для предпросмотра, и API при создании брони.
 *
 * Правила:
 * 1. Меньше 24 ч и есть цена за час → почасово (неполный час = час),
 *    но не дороже суток. Иначе сутки = ceil(часы / 24).
 * 2. Скидка: ≥ 28 суток — max(месячная, недельная), ≥ 7 суток — недельная.
 * 3. Промокод — к аренде после скидки; сумма промокода не больше аренды.
 * 4. Комиссия — % от аренды по тарифу арендатора (10 % / 5 %).
 * 5. Залог — заданный или 30 % оценочной стоимости.
 * Округление — до копейки, половина вверх.
 */
export function calculatePrice(
  item: PricingItem,
  range: { start: Date; end: Date },
  opts: { plan?: Plan; promo?: Promo | null } = {},
): PriceBreakdown {
  assertMoney(item.pricePerDay, 'pricePerDay');
  if (item.pricePerDay <= 0) throw new PricingError('Цена за сутки должна быть больше нуля');
  if (item.pricePerHour != null) assertMoney(item.pricePerHour, 'pricePerHour');

  const ms = range.end.getTime() - range.start.getTime();
  if (!Number.isFinite(ms) || ms <= 0) {
    throw new PricingError('Дата окончания должна быть позже даты начала');
  }
  const hours = Math.ceil(ms / HOUR_MS);

  let unitType: PriceBreakdown['unitType'];
  let units: number;
  let base: number;
  let discountPct = 0;

  if (hours < 24 && item.pricePerHour) {
    unitType = 'hour';
    units = hours;
    base = Math.min(hours * item.pricePerHour, item.pricePerDay);
  } else {
    unitType = 'day';
    units = Math.ceil(hours / 24);
    base = units * item.pricePerDay;
    if (units >= 28) discountPct = Math.max(item.monthDiscountPct, item.weekDiscountPct);
    else if (units >= 7) discountPct = item.weekDiscountPct;
  }

  const discount = percentOf(base, clampPct(discountPct));
  const afterDiscount = base - discount;

  let promoDiscount = 0;
  if (opts.promo) {
    promoDiscount =
      'percent' in opts.promo
        ? percentOf(afterDiscount, clampPct(opts.promo.percent))
        : Math.min(Math.max(0, Math.round(opts.promo.amount)), afterDiscount);
  }

  const rent = afterDiscount - promoDiscount;
  const commission = percentOf(rent, COMMISSION_PERCENT[opts.plan ?? 'free']);
  const deposit =
    item.deposit != null ? item.deposit : percentOf(item.estimatedValue, DEFAULT_DEPOSIT_PERCENT);

  return {
    unitType,
    units,
    base,
    discount,
    promoDiscount,
    rent,
    commission,
    total: rent + commission,
    deposit,
  };
}

/** «3 суток», «5 часов» — для разбивки цены. */
export function periodLabel(unitType: PriceBreakdown['unitType'], units: number): string {
  const forms = unitType === 'hour' ? ['час', 'часа', 'часов'] : ['сутки', 'суток', 'суток'];
  return `${units} ${pluralRu(units, forms as [string, string, string])}`;
}

export function pluralRu(n: number, [one, few, many]: [string, string, string]): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

function percentOf(value: number, pct: number): number {
  return Math.round((value * pct) / 100);
}

function clampPct(pct: number): number {
  return Math.min(100, Math.max(0, pct));
}

function assertMoney(v: number, name: string) {
  if (!Number.isSafeInteger(v) || v < 0) {
    throw new PricingError(`${name}: ожидаются целые неотрицательные копейки, получено ${v}`);
  }
}
