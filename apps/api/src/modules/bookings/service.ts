import {
  APPROVED_TTL_MS,
  PENDING_TTL_MS,
  transition,
  type Actor,
  type BookingEvent,
  type BookingStatus,
  type CreateBookingInput,
} from '@sharethings/shared';
import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { AppError, conflict, forbidden, notFound } from '../../lib/errors';
import { systemMessage } from '../chat/service';
import { quote } from '../pricing/quote';

type Tx = Prisma.TransactionClient;

/** Нарушение EXCLUDE Booking_no_overlap (SQLSTATE 23P01) — даты уже заняты. */
function isOverlap(e: unknown) {
  const text = e instanceof Error ? `${e.message} ${JSON.stringify(e)}` : '';
  return text.includes('23P01') || text.includes('Booking_no_overlap');
}

const DATES_TAKEN = () => conflict('DATES_TAKEN', 'На эти даты вещь уже забронирована');

/** Окно претензий после возврата (TASKS 10.3). */
export const CLAIM_TTL_MS = 24 * 3_600_000;

const TTL: Partial<Record<BookingStatus, number>> = {
  pending: PENDING_TTL_MS,
  approved: APPROVED_TTL_MS,
  returned: CLAIM_TTL_MS,
};

const ttl = (status: BookingStatus) => {
  const ms = TTL[status];
  return ms ? new Date(Date.now() + ms) : null;
};

/** Уведомление в вебе + задача в Outbox для бота (отправит этап 12). */
export async function notify(
  tx: Tx,
  userId: string,
  type: string,
  payload: Record<string, unknown>,
) {
  await tx.notification.create({
    data: { userId, type, payload: payload as Prisma.InputJsonValue },
  });
  await tx.outbox.create({
    data: { type: `notify.${type}`, payload: { userId, ...payload } as Prisma.InputJsonValue },
  });
}

/** POST /bookings (TASKS 8.1): цена и доступность — только через quote(). */
export async function createBooking(
  prisma: PrismaClient,
  renterId: string,
  input: CreateBookingInput,
) {
  const q = await quote(prisma, input, renterId);
  if (q.problems.includes('На эти даты вещь занята')) throw DATES_TAKEN();
  if (q.problems.length) throw new AppError(422, 'NOT_BOOKABLE', q.problems[0]!, q.problems);

  const item = await prisma.item.findUniqueOrThrow({
    where: { id: input.itemId },
    select: { ownerId: true, instantBook: true, title: true },
  });
  const promo = q.promo?.applied
    ? await prisma.promoCode.findUnique({ where: { code: q.promo.code } })
    : null;
  const status: BookingStatus = item.instantBook ? 'approved' : 'pending';
  const b = q.breakdown;

  let booking;
  try {
    booking = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.create({
        data: {
          itemId: input.itemId,
          renterId,
          ownerId: item.ownerId,
          startAt: input.range.start,
          endAt: input.range.end,
          status,
          priceBreakdown: b,
          rent: BigInt(b.rent),
          commission: BigInt(b.commission),
          deposit: BigInt(b.deposit),
          total: BigInt(b.total),
          promoCodeId: promo?.id,
          message: input.message,
          expiresAt: ttl(status),
        },
      });
      await tx.bookingEvent.create({
        data: { bookingId: booking.id, from: null, to: status, actorId: renterId },
      });
      if (promo)
        await tx.promoCode.update({ where: { id: promo.id }, data: { used: { increment: 1 } } });
      await notify(
        tx,
        item.ownerId,
        status === 'pending' ? 'booking.requested' : 'booking.instant',
        {
          bookingId: booking.id,
          title: item.title,
        },
      );
      return booking;
    });
  } catch (e) {
    if (isOverlap(e)) throw DATES_TAKEN();
    throw e;
  }
  await systemMessage(prisma, booking.id, status);
  return booking;
}

const NOTICE: Partial<Record<BookingEvent, string>> = {
  approve: 'booking.approved',
  reject: 'booking.rejected',
  cancel: 'booking.cancelled',
  expire: 'booking.expired',
  handover: 'booking.handed_over',
  return: 'booking.returned',
  dispute: 'booking.disputed',
  complete: 'booking.completed',
  resolve: 'booking.resolved',
};

/**
 * Переход по машине состояний (TASKS 8.2). Обновление условное (where status = from):
 * параллельный переход того же объекта получит 409, а не перезапишет статус.
 */
export async function applyEvent(
  prisma: PrismaClient,
  bookingId: string,
  event: BookingEvent,
  by: {
    userId: string | null;
    actor?: Actor;
    reason?: string;
    payload?: Record<string, unknown>;
  },
) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { item: { select: { title: true } } },
  });
  if (!booking) throw notFound('Бронь не найдена');

  let actor = by.actor;
  if (!actor) {
    if (by.userId === booking.ownerId) actor = 'owner';
    else if (by.userId === booking.renterId) actor = 'renter';
    else throw notFound('Бронь не найдена');
  }

  const t = transition(booking.status, event, actor);
  if (!t.ok) {
    if (t.reason === 'forbidden') throw forbidden('Это действие доступно другой стороне сделки');
    throw conflict('INVALID_STATE', 'Сейчас это действие недоступно — статус брони изменился');
  }

  let to: BookingStatus;
  try {
    to = await prisma.$transaction(async (tx) => {
      const res = await tx.booking.updateMany({
        where: { id: booking.id, status: booking.status },
        data: { status: t.to, expiresAt: ttl(t.to) },
      });
      if (res.count === 0) throw conflict('INVALID_STATE', 'Статус брони уже изменился');
      await tx.bookingEvent.create({
        data: {
          bookingId: booking.id,
          from: booking.status,
          to: t.to,
          actorId: by.userId,
          payload:
            by.reason || by.payload
              ? ({ ...by.payload, reason: by.reason } as Prisma.InputJsonValue)
              : undefined,
        },
      });
      const type = NOTICE[event];
      if (type) {
        const payload = { bookingId: booking.id, title: booking.item.title };
        // Инициатор уведомление не получает; system/admin — обе стороны.
        if (by.userId !== booking.renterId) await notify(tx, booking.renterId, type, payload);
        if (by.userId !== booking.ownerId) await notify(tx, booking.ownerId, type, payload);
      }
      return t.to;
    });
  } catch (e) {
    if (isOverlap(e)) throw DATES_TAKEN();
    throw e;
  }
  await systemMessage(prisma, booking.id, to);
  return to;
}

/** Cron (TASKS 8.4): pending без ответа 24 ч и approved без оплаты 2 ч → expired. */
export async function expireStale(
  prisma: PrismaClient,
  onExpired?: (bookingId: string) => Promise<void>,
) {
  const stale = await prisma.booking.findMany({
    where: { status: { in: ['pending', 'approved'] }, expiresAt: { lt: new Date() } },
    select: { id: true },
    take: 200,
  });
  let n = 0;
  for (const { id } of stale) {
    await applyEvent(prisma, id, 'expire', { userId: null, actor: 'system' })
      .then(async () => {
        n++;
        await onExpired?.(id);
      })
      .catch(() => undefined); // статус успели изменить — не ошибка
  }
  return n;
}
