import { z } from 'zod';
import type { Env } from '../../env';
import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { isOwnCloudinaryUrl } from '../../lib/cloudinary';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { applyEvent, notify } from '../bookings/service';
import type { Payments } from '../payments/service';
import { recalcUser } from '../reviews/service';

/** Обязательные ракурсы протокола (TASKS 10.1) — по одному фото на каждый. */
export const ANGLES = ['Общий вид', 'Спереди', 'Сзади и бока', 'Комплектация'] as const;

type Kind = 'handover' | 'return';

/** Статус брони, в котором составляется протокол. */
const STAGE: Record<Kind, 'paid' | 'handed_over'> = { handover: 'paid', return: 'handed_over' };

/** Без Cloudinary в разработке фото хранится как сжатый data:URL (до ~300 КБ). */
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function photoUrl(env: Env) {
  return z
    .string()
    .max(400_000)
    .refine(
      (u) => isOwnCloudinaryUrl(env, u) || (env.NODE_ENV !== 'production' && DATA_URL.test(u)),
      'Фото можно загрузить только через ShareThings',
    );
}

export const protocolInput = (env: Env) =>
  z.object({
    photos: z.array(photoUrl(env)).length(ANGLES.length, 'Снимите все обязательные ракурсы'),
    checklist: z
      .array(z.object({ label: z.string().trim().min(1).max(80), ok: z.boolean() }))
      .min(1)
      .max(15),
    note: z.string().trim().max(1000).optional(),
  });

export const disputeInput = (env: Env) =>
  z.object({
    reason: z.string().trim().min(10, 'Опишите проблему подробнее').max(2000),
    photos: z.array(photoUrl(env)).max(6).default([]),
  });

async function loadParty(prisma: PrismaClient, bookingId: string, userId: string) {
  const b = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { item: { select: { title: true } } },
  });
  if (!b || (b.ownerId !== userId && b.renterId !== userId)) throw notFound('Бронь не найдена');
  return { b, role: b.ownerId === userId ? ('owner' as const) : ('renter' as const) };
}

/**
 * Составить или переснять протокол (TASKS 10.2, 10.3). Автор подтверждает сразу,
 * подтверждение второй стороны сбрасывается — она должна увидеть новую версию.
 */
export async function saveProtocol(
  prisma: PrismaClient,
  bookingId: string,
  userId: string,
  kind: Kind,
  input: z.infer<ReturnType<typeof protocolInput>>,
) {
  const { b, role } = await loadParty(prisma, bookingId, userId);
  if (b.status !== STAGE[kind]) {
    throw conflict('INVALID_STATE', 'Сейчас этот протокол составить нельзя');
  }
  const now = new Date();
  const confirm = {
    confirmedByOwnerAt: role === 'owner' ? now : null,
    confirmedByRenterAt: role === 'renter' ? now : null,
  };
  const data = {
    photos: input.photos,
    checklist: input.checklist as Prisma.InputJsonValue,
    note: input.note ?? null,
    ...confirm,
  };
  await prisma.$transaction(async (tx) => {
    await tx.handoverProtocol.upsert({
      where: { bookingId_kind: { bookingId, kind } },
      create: { bookingId, kind, ...data },
      update: data,
    });
    await notify(tx, role === 'owner' ? b.renterId : b.ownerId, `protocol.${kind}`, {
      bookingId,
      title: b.item.title,
    });
  });
}

/** Подтверждение второй стороной. Второе подтверждение двигает бронь дальше. */
export async function confirmProtocol(
  prisma: PrismaClient,
  bookingId: string,
  userId: string,
  kind: Kind,
) {
  const { b, role } = await loadParty(prisma, bookingId, userId);
  if (b.status !== STAGE[kind]) throw conflict('INVALID_STATE', 'Протокол уже подтверждён');
  const field = role === 'owner' ? 'confirmedByOwnerAt' : 'confirmedByRenterAt';
  // Условное обновление: двойной клик или две вкладки не подтвердят дважды.
  const res = await prisma.handoverProtocol.updateMany({
    where: { bookingId, kind, [field]: null },
    data: { [field]: new Date() },
  });
  if (res.count === 0) {
    const exists = await prisma.handoverProtocol.count({ where: { bookingId, kind } });
    throw exists
      ? conflict('ALREADY_CONFIRMED', 'Вы уже подтвердили протокол')
      : notFound('Протокол ещё не составлен');
  }
  const p = await prisma.handoverProtocol.findUniqueOrThrow({
    where: { bookingId_kind: { bookingId, kind } },
  });
  if (p.confirmedByOwnerAt && p.confirmedByRenterAt) {
    return applyEvent(prisma, bookingId, kind === 'handover' ? 'handover' : 'return', {
      userId,
      actor: 'system',
    });
  }
  return b.status;
}

/** Открыть спор (TASKS 10.6): после выдачи или в окно претензий после возврата. */
export async function openDispute(
  prisma: PrismaClient,
  bookingId: string,
  userId: string,
  input: z.infer<ReturnType<typeof disputeInput>>,
) {
  await loadParty(prisma, bookingId, userId);
  const status = await applyEvent(prisma, bookingId, 'dispute', {
    userId,
    reason: input.reason,
    payload: { photos: input.photos },
  });
  await prisma.dispute.upsert({
    where: { bookingId },
    create: { bookingId, openedById: userId, reason: input.reason },
    update: { openedById: userId, reason: input.reason, status: 'open', resolvedAt: null },
  });
  return status;
}

/** Закрыть сделку без претензий: досрочно владельцем или cron по истечении 24 ч. */
export async function completeBooking(
  prisma: PrismaClient,
  payments: Payments,
  bookingId: string,
  by: { userId: string | null; actor?: 'system' },
) {
  const status = await applyEvent(prisma, bookingId, 'complete', by);
  await payments.settleDeposit(bookingId, 0);
  await refreshParties(prisma, bookingId);
  return status;
}

/** Решение спора админом (TASKS 10.6): удержать часть залога, остальное разморозить. */
export async function resolveDispute(
  prisma: PrismaClient,
  payments: Payments,
  disputeId: string,
  adminId: string,
  input: { capture: number; resolution: string },
) {
  const d = await prisma.dispute.findUnique({
    where: { id: disputeId },
    include: { booking: { select: { id: true, deposit: true, ownerId: true } } },
  });
  if (!d) throw notFound('Спор не найден');
  if (d.status !== 'open') throw conflict('INVALID_STATE', 'Спор уже решён');
  if (input.capture > Number(d.booking.deposit)) {
    throw badRequest('Нельзя удержать больше залога');
  }

  // Сначала деньги: при сбое провайдера спор останется открытым и его можно решить снова.
  await payments.settleDeposit(d.bookingId, input.capture);
  await applyEvent(prisma, d.bookingId, 'resolve', {
    userId: adminId,
    actor: 'admin',
    reason: input.resolution,
    payload: { captured: input.capture },
  });
  await prisma.$transaction(async (tx) => {
    await tx.dispute.update({
      where: { id: d.id },
      data: {
        status: 'resolved',
        resolution: input.resolution,
        capturedAmount: BigInt(input.capture),
        resolvedById: adminId,
        resolvedAt: new Date(),
      },
    });
    // Удержанное из залога уходит владельцу в журнал выплат.
    if (input.capture > 0) {
      await tx.payout.create({
        data: {
          ownerId: d.booking.ownerId,
          bookingId: d.bookingId,
          amount: BigInt(input.capture),
        },
      });
    }
  });
  await refreshParties(prisma, d.bookingId);
}

/** Число сделок и trust сторон меняются с каждой завершённой сделкой. */
async function refreshParties(prisma: PrismaClient, bookingId: string) {
  const b = await prisma.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: { ownerId: true, renterId: true },
  });
  await recalcUser(prisma, b.ownerId);
  await recalcUser(prisma, b.renterId);
}

/** Cron: возвраты без претензий за 24 ч → completed и снятие холда (TASKS 10.3). */
export async function completeStale(prisma: PrismaClient, payments: Payments) {
  const rows = await prisma.booking.findMany({
    where: { status: 'returned', expiresAt: { lt: new Date() } },
    select: { id: true },
    take: 200,
  });
  let n = 0;
  for (const { id } of rows) {
    await completeBooking(prisma, payments, id, { userId: null, actor: 'system' })
      .then(() => n++)
      .catch(() => undefined); // успели открыть спор — не ошибка
  }
  return n;
}

const DAY = 24 * 3_600_000;

/** Напоминания о выдаче и возврате за сутки (TASKS 10.5). Каждое — один раз на бронь. */
export async function sendReminders(prisma: PrismaClient) {
  const now = Date.now();
  const soon = new Date(now + DAY);
  const jobs = [
    { type: 'booking.handover_soon', status: 'paid' as const, field: 'startAt' as const },
    { type: 'booking.return_soon', status: 'handed_over' as const, field: 'endAt' as const },
  ];
  let n = 0;
  for (const j of jobs) {
    const rows = await prisma.booking.findMany({
      where: { status: j.status, [j.field]: { lte: soon, gte: new Date(now - DAY) } },
      select: { id: true, ownerId: true, renterId: true, item: { select: { title: true } } },
      take: 200,
    });
    for (const b of rows) {
      const sent = await prisma.notification.count({
        where: { type: j.type, payload: { path: ['bookingId'], equals: b.id } },
      });
      if (sent) continue;
      await prisma.$transaction(async (tx) => {
        const payload = { bookingId: b.id, title: b.item.title };
        await notify(tx, b.ownerId, j.type, payload);
        await notify(tx, b.renterId, j.type, payload);
      });
      n++;
    }
  }

  // TASKS 13.5: оплата — за час до отмены; отзыв — через сутки после завершения.
  const once = async (userId: string, type: string, bookingId: string, title: string) => {
    const sent = await prisma.notification.count({
      where: { userId, type, payload: { path: ['bookingId'], equals: bookingId } },
    });
    if (sent) return;
    await prisma.$transaction((tx) => notify(tx, userId, type, { bookingId, title }));
    n++;
  };
  const unpaid = await prisma.booking.findMany({
    where: { status: 'approved', expiresAt: { lte: new Date(now + 3_600_000), gt: new Date(now) } },
    select: { id: true, renterId: true, item: { select: { title: true } } },
    take: 200,
  });
  for (const b of unpaid) await once(b.renterId, 'booking.pay_soon', b.id, b.item.title);

  const done = await prisma.booking.findMany({
    where: {
      status: 'completed',
      updatedAt: { lte: new Date(now - DAY), gte: new Date(now - 3 * DAY) },
    },
    select: {
      id: true,
      ownerId: true,
      renterId: true,
      item: { select: { title: true } },
      reviews: { select: { authorId: true } },
    },
    take: 200,
  });
  for (const b of done) {
    for (const u of [b.ownerId, b.renterId]) {
      if (!b.reviews.some((r) => r.authorId === u)) {
        await once(u, 'booking.review_ask', b.id, b.item.title);
      }
    }
  }
  return n;
}
