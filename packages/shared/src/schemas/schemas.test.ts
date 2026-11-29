import { describe, expect, it } from 'vitest';
import { registerSchema } from './auth';
import { createBookingSchema } from './bookings';
import { createItemSchema, itemSearchSchema } from './items';

const item = {
  categoryId: 'cat1',
  title: 'Палатка на троих',
  description: 'Лёгкая трёхместная палатка, ставится за 5 минут.',
  condition: 'good',
  pricePerDay: 60_000,
  estimatedValue: 2_000_000,
  lat: 41.31,
  lng: 69.28,
  areaLabel: 'Юнусабад',
};

describe('zod-схемы', () => {
  it('регистрация: email приводится к нижнему регистру', () => {
    const r = registerSchema.parse({
      name: 'Аня',
      email: 'Anna@Example.COM',
      password: 'secret12',
    });
    expect(r.email).toBe('anna@example.com');
  });
  it('регистрация: пароль без цифры отклоняется', () => {
    expect(
      registerSchema.safeParse({ name: 'Аня', email: 'a@b.uz', password: 'password' }).success,
    ).toBe(false);
  });
  it('вещь: значения по умолчанию', () => {
    const r = createItemSchema.parse(item);
    expect(r).toMatchObject({ weekDiscountPct: 0, minDays: 1, maxDays: 30, instantBook: false });
  });
  it('вещь: maxDays < minDays отклоняется', () => {
    expect(createItemSchema.safeParse({ ...item, minDays: 5, maxDays: 2 }).success).toBe(false);
  });
  it('вещь: дробная цена отклоняется', () => {
    expect(createItemSchema.safeParse({ ...item, pricePerDay: 600.5 }).success).toBe(false);
  });
  it('поиск: строки из URL приводятся к числам и датам', () => {
    const r = itemSearchSchema.parse({
      priceMax: '1500',
      lat: '41.3',
      from: '2026-12-12',
      limit: '10',
    });
    expect(r).toMatchObject({
      priceMax: 1500,
      lat: 41.3,
      limit: 10,
      radiusKm: 10,
      sort: 'relevance',
    });
    expect(r.from).toBeInstanceOf(Date);
  });
  it('бронь: конец раньше начала отклоняется', () => {
    const r = createBookingSchema.safeParse({
      itemId: 'i1',
      range: { start: '2026-12-12', end: '2026-12-10' },
    });
    expect(r.success).toBe(false);
  });
  it('бронь: промокод приводится к верхнему регистру', () => {
    const r = createBookingSchema.parse({
      itemId: 'i1',
      range: { start: '2026-12-12', end: '2026-12-14' },
      promoCode: 'welcome-10',
    });
    expect(r.promoCode).toBe('WELCOME-10');
  });
});
