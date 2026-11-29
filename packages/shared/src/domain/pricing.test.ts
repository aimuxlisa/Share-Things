import { describe, expect, it } from 'vitest';
import {
  calculatePrice,
  periodLabel,
  PricingError,
  type Plan,
  type PricingItem,
  type Promo,
} from './pricing';

// AC-03: 30 эталонных случаев. Все суммы — копейки.
const T0 = new Date('2026-12-12T10:00:00Z');
const h = (n: number) => new Date(T0.getTime() + n * 3_600_000);
const d = (n: number) => h(n * 24);

const base: PricingItem = {
  pricePerHour: null,
  pricePerDay: 60_000, // 600 ₽
  weekDiscountPct: 0,
  monthDiscountPct: 0,
  deposit: 500_000,
  estimatedValue: 2_000_000,
};

type Case = {
  name: string;
  item?: Partial<PricingItem>;
  end: Date;
  plan?: Plan;
  promo?: Promo;
  expect: Partial<ReturnType<typeof calculatePrice>>;
};

const CASES: Case[] = [
  // --- Сутки ---
  {
    name: '1 сутки',
    end: d(1),
    expect: { unitType: 'day', units: 1, rent: 60_000, commission: 6_000, total: 66_000 },
  },
  { name: '2 суток', end: d(2), expect: { units: 2, rent: 120_000, total: 132_000 } },
  {
    name: '1 сутки + 1 минута = 2 суток',
    end: new Date(d(1).getTime() + 60_000),
    expect: { units: 2, rent: 120_000 },
  },
  { name: '25 часов = 2 суток', end: h(25), expect: { units: 2 } },
  {
    name: '6 суток без скидки',
    item: { weekDiscountPct: 10 },
    end: d(6),
    expect: { units: 6, discount: 0, rent: 360_000 },
  },
  {
    name: '7 суток: недельная скидка 10 %',
    item: { weekDiscountPct: 10 },
    end: d(7),
    expect: { base: 420_000, discount: 42_000, rent: 378_000, commission: 37_800 },
  },
  {
    name: '27 суток: всё ещё недельная',
    item: { weekDiscountPct: 10, monthDiscountPct: 25 },
    end: d(27),
    expect: { discount: 162_000 },
  },
  {
    name: '28 суток: месячная 25 %',
    item: { weekDiscountPct: 10, monthDiscountPct: 25 },
    end: d(28),
    expect: { base: 1_680_000, discount: 420_000, rent: 1_260_000 },
  },
  {
    name: '30 суток: месячная меньше недельной → берётся большая',
    item: { weekDiscountPct: 15, monthDiscountPct: 5 },
    end: d(30),
    expect: { discount: 270_000 },
  },
  { name: '7 суток без настроенных скидок', end: d(7), expect: { discount: 0, rent: 420_000 } },
  // --- Часы ---
  {
    name: '3 часа почасово',
    item: { pricePerHour: 10_000 },
    end: h(3),
    expect: { unitType: 'hour', units: 3, rent: 30_000, commission: 3_000 },
  },
  {
    name: '30 минут = 1 час',
    item: { pricePerHour: 10_000 },
    end: new Date(T0.getTime() + 1_800_000),
    expect: { units: 1, rent: 10_000 },
  },
  {
    name: '2 ч 1 мин = 3 часа',
    item: { pricePerHour: 10_000 },
    end: new Date(h(2).getTime() + 60_000),
    expect: { units: 3 },
  },
  {
    name: 'почасово не дороже суток',
    item: { pricePerHour: 10_000 },
    end: h(10),
    expect: { unitType: 'hour', base: 60_000, rent: 60_000 },
  },
  {
    name: '23 часа с ценой за час',
    item: { pricePerHour: 2_000 },
    end: h(23),
    expect: { unitType: 'hour', units: 23, rent: 46_000 },
  },
  {
    name: 'ровно 24 часа → сутки',
    item: { pricePerHour: 2_000 },
    end: h(24),
    expect: { unitType: 'day', units: 1, rent: 60_000 },
  },
  {
    name: '5 часов без цены за час → сутки',
    end: h(5),
    expect: { unitType: 'day', units: 1, rent: 60_000 },
  },
  {
    name: 'почасово скидка недели не применяется',
    item: { pricePerHour: 5_000, weekDiscountPct: 50 },
    end: h(4),
    expect: { discount: 0, rent: 20_000 },
  },
  // --- Тариф ---
  {
    name: 'Premium: комиссия 5 %',
    plan: 'premium',
    end: d(2),
    expect: { commission: 6_000, total: 126_000 },
  },
  { name: 'Free явно: комиссия 10 %', plan: 'free', end: d(2), expect: { commission: 12_000 } },
  {
    name: 'комиссия округляется до копейки',
    item: { pricePerDay: 12_345 },
    end: d(1),
    expect: { commission: 1_235, total: 13_580 },
  },
  // --- Промокоды ---
  {
    name: 'промокод 20 %',
    promo: { percent: 20 },
    end: d(2),
    expect: { promoDiscount: 24_000, rent: 96_000, commission: 9_600 },
  },
  {
    name: 'промокод суммой 500 ₽',
    promo: { amount: 50_000 },
    end: d(2),
    expect: { promoDiscount: 50_000, rent: 70_000 },
  },
  {
    name: 'промокод больше аренды → аренда 0',
    promo: { amount: 999_999 },
    end: d(1),
    expect: { promoDiscount: 60_000, rent: 0, commission: 0, total: 0 },
  },
  {
    name: 'промокод после недельной скидки',
    item: { weekDiscountPct: 10 },
    promo: { percent: 10 },
    end: d(7),
    expect: { discount: 42_000, promoDiscount: 37_800, rent: 340_200 },
  },
  {
    name: 'промокод 150 % ограничен 100 %',
    promo: { percent: 150 },
    end: d(1),
    expect: { rent: 0 },
  },
  // --- Залог ---
  { name: 'залог задан владельцем', end: d(1), expect: { deposit: 500_000 } },
  {
    name: 'залог не задан → 30 % оценки',
    item: { deposit: null },
    end: d(1),
    expect: { deposit: 600_000 },
  },
  { name: 'залог 0 — без залога', item: { deposit: 0 }, end: d(1), expect: { deposit: 0 } },
  { name: 'залог не входит в total', end: d(1), expect: { total: 66_000, deposit: 500_000 } },
];

describe('calculatePrice — 30 эталонов (AC-03)', () => {
  it('эталонов ровно 30', () => expect(CASES).toHaveLength(30));

  it.each(CASES)('$name', (c) => {
    const r = calculatePrice(
      { ...base, ...c.item },
      { start: T0, end: c.end },
      { plan: c.plan, promo: c.promo },
    );
    expect(r).toMatchObject(c.expect);
    // Инварианты для любого случая.
    expect(r.rent).toBe(r.base - r.discount - r.promoDiscount);
    expect(r.total).toBe(r.rent + r.commission);
    for (const v of Object.values(r))
      if (typeof v === 'number') expect(Number.isInteger(v)).toBe(true);
  });
});

describe('calculatePrice — ошибки', () => {
  it('конец раньше начала', () => {
    expect(() => calculatePrice(base, { start: d(1), end: T0 })).toThrow(PricingError);
  });
  it('нулевая длительность', () => {
    expect(() => calculatePrice(base, { start: T0, end: T0 })).toThrow(PricingError);
  });
  it('дробные копейки', () => {
    expect(() => calculatePrice({ ...base, pricePerDay: 100.5 }, { start: T0, end: d(1) })).toThrow(
      PricingError,
    );
  });
  it('нулевая цена', () => {
    expect(() => calculatePrice({ ...base, pricePerDay: 0 }, { start: T0, end: d(1) })).toThrow(
      PricingError,
    );
  });
});

describe('periodLabel', () => {
  it.each([
    ['day', 1, '1 сутки'],
    ['day', 3, '3 суток'],
    ['day', 21, '21 сутки'],
    ['hour', 1, '1 час'],
    ['hour', 3, '3 часа'],
    ['hour', 11, '11 часов'],
    ['hour', 22, '22 часа'],
  ] as const)('%s × %d → %s', (unit, n, label) => {
    expect(periodLabel(unit, n)).toBe(label);
  });
});
