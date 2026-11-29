import { describe, expect, it } from 'vitest';
import { BOOKING_STATUSES } from './bookingStatus';
import { availableEvents, transition, type BookingEvent } from './bookingMachine';

describe('transition — разрешённые переходы', () => {
  it.each([
    ['pending', 'approve', 'owner', 'approved'],
    ['pending', 'reject', 'owner', 'rejected'],
    ['pending', 'cancel', 'renter', 'cancelled'],
    ['pending', 'expire', 'system', 'expired'],
    ['approved', 'pay', 'system', 'paid'],
    ['approved', 'expire', 'system', 'expired'],
    ['approved', 'cancel', 'owner', 'cancelled'],
    ['paid', 'cancel', 'renter', 'cancelled'],
    ['paid', 'handover', 'system', 'handed_over'],
    ['handed_over', 'return', 'system', 'returned'],
    ['handed_over', 'dispute', 'owner', 'disputed'],
    ['returned', 'dispute', 'renter', 'disputed'],
    ['returned', 'complete', 'system', 'completed'],
    ['returned', 'complete', 'owner', 'completed'],
    ['disputed', 'resolve', 'admin', 'completed'],
  ] as const)('%s --%s(%s)--> %s', (from, event, actor, to) => {
    expect(transition(from, event, actor)).toEqual({ ok: true, to });
  });
});

describe('transition — запреты', () => {
  it('арендатор не может подтвердить свою бронь', () => {
    expect(transition('pending', 'approve', 'renter')).toEqual({ ok: false, reason: 'forbidden' });
  });
  it('оплата пользователем напрямую запрещена — только вебхук', () => {
    expect(transition('approved', 'pay', 'renter')).toEqual({ ok: false, reason: 'forbidden' });
  });
  it('нельзя отменить вещь, которая уже у арендатора', () => {
    expect(transition('handed_over', 'cancel', 'renter')).toEqual({
      ok: false,
      reason: 'invalid_state',
    });
  });
  it('спор решает только админ', () => {
    expect(transition('disputed', 'resolve', 'owner').ok).toBe(false);
  });

  it('из финальных статусов нет выхода', () => {
    const events: BookingEvent[] = [
      'approve',
      'reject',
      'cancel',
      'expire',
      'pay',
      'handover',
      'return',
      'dispute',
      'complete',
      'resolve',
    ];
    for (const from of ['completed', 'rejected', 'cancelled', 'expired'] as const) {
      for (const e of events) {
        for (const actor of ['renter', 'owner', 'system', 'admin'] as const) {
          expect(transition(from, e, actor).ok).toBe(false);
        }
      }
    }
  });
});

describe('availableEvents', () => {
  it('владелец на pending видит подтвердить/отклонить/отменить', () => {
    expect(availableEvents('pending', 'owner').sort()).toEqual(['approve', 'cancel', 'reject']);
  });
  it('у каждого статуса проверка не падает', () => {
    for (const s of BOOKING_STATUSES) expect(() => availableEvents(s, 'renter')).not.toThrow();
  });
});
