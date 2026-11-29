import type { BookingStatus } from './bookingStatus';

/** Кто совершает действие. system — cron и вебхуки оплаты. */
export type Actor = 'renter' | 'owner' | 'system' | 'admin';

export type BookingEvent =
  | 'approve'
  | 'reject'
  | 'cancel'
  | 'expire'
  | 'pay'
  | 'handover'
  | 'return'
  | 'dispute'
  | 'complete'
  | 'resolve';

type Rule = { from: BookingStatus[]; to: BookingStatus; actors: Actor[] };

/**
 * Таблица переходов (SPEC § 4.2). Всё, чего нет в таблице, запрещено (→ 409).
 * handover/return — подтверждение обеими сторонами проверяет сервис;
 * сюда приходит событие, когда второе подтверждение получено.
 */
const RULES: Record<BookingEvent, Rule> = {
  approve: { from: ['pending'], to: 'approved', actors: ['owner'] },
  reject: { from: ['pending'], to: 'rejected', actors: ['owner'] },
  cancel: { from: ['pending', 'approved', 'paid'], to: 'cancelled', actors: ['renter', 'owner'] },
  expire: { from: ['pending', 'approved'], to: 'expired', actors: ['system'] },
  pay: { from: ['approved'], to: 'paid', actors: ['system'] },
  handover: { from: ['paid'], to: 'handed_over', actors: ['system'] },
  return: { from: ['handed_over'], to: 'returned', actors: ['system'] },
  dispute: { from: ['handed_over', 'returned'], to: 'disputed', actors: ['renter', 'owner'] },
  complete: { from: ['returned'], to: 'completed', actors: ['system', 'owner'] },
  resolve: { from: ['disputed'], to: 'completed', actors: ['admin'] },
};

export type TransitionResult =
  { ok: true; to: BookingStatus } | { ok: false; reason: 'invalid_state' | 'forbidden' };

export function transition(
  from: BookingStatus,
  event: BookingEvent,
  actor: Actor,
): TransitionResult {
  const rule = RULES[event];
  if (!rule.from.includes(from)) return { ok: false, reason: 'invalid_state' };
  if (!rule.actors.includes(actor)) return { ok: false, reason: 'forbidden' };
  return { ok: true, to: rule.to };
}

/** Какие действия доступны участнику сейчас — для кнопок на странице брони. */
export function availableEvents(from: BookingStatus, actor: Actor): BookingEvent[] {
  return (Object.keys(RULES) as BookingEvent[]).filter((e) => transition(from, e, actor).ok);
}

/** Статусы, которые занимают даты вещи (совпадает с exclusion constraint в БД). */
export const BLOCKING_STATUSES: readonly BookingStatus[] = ['approved', 'paid', 'handed_over'];

export const FINAL_STATUSES: readonly BookingStatus[] = [
  'completed',
  'rejected',
  'cancelled',
  'expired',
];

/** Время на ответ владельца и на оплату (SPEC § 4.2). */
export const PENDING_TTL_MS = 24 * 3_600_000;
export const APPROVED_TTL_MS = 2 * 3_600_000;
