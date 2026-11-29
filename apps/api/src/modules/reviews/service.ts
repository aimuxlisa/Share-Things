import { trustScore, type CreateReviewInput } from '@sharethings/shared';
import type { PrismaClient } from '../../generated/prisma/client';
import { conflict, notFound } from '../../lib/errors';
import { notify } from '../bookings/service';

/** Окно отзывов и срок слепого раскрытия (PRD § 5: 14 дней). */
export const REVIEW_WINDOW_MS = 14 * 24 * 3_600_000;

async function completedAt(prisma: PrismaClient, bookingId: string) {
  const ev = await prisma.bookingEvent.findFirst({
    where: { bookingId, to: 'completed' },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
  return ev?.createdAt ?? null;
}

/** Может ли участник оставить отзыв: сделка завершена, 14 дней не прошло, отзыва ещё нет. */
export async function reviewState(prisma: PrismaClient, bookingId: string, userId: string) {
  const [done, mine, theirs] = await Promise.all([
    completedAt(prisma, bookingId),
    prisma.review.findUnique({ where: { bookingId_authorId: { bookingId, authorId: userId } } }),
    prisma.review.findFirst({ where: { bookingId, authorId: { not: userId } } }),
  ]);
  const open = !!done && Date.now() - done.getTime() < REVIEW_WINDOW_MS;
  return {
    canReview: open && !mine,
    mine: mine && { rating: mine.rating, text: mine.text, published: !!mine.publishedAt },
    /** Отзыв второй стороны виден только после раскрытия. */
    theirs: theirs?.publishedAt ? { rating: theirs.rating, text: theirs.text } : null,
    theirsWaiting: !!theirs && !theirs.publishedAt,
  };
}

/** Отзыв (TASKS 11.5): виден, когда оставили оба или прошло 14 дней. */
export async function createReview(
  prisma: PrismaClient,
  bookingId: string,
  userId: string,
  input: CreateReviewInput,
) {
  const b = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { item: { select: { title: true } } },
  });
  if (!b || (b.ownerId !== userId && b.renterId !== userId)) throw notFound('Бронь не найдена');
  const state = await reviewState(prisma, bookingId, userId);
  if (state.mine) throw conflict('ALREADY_REVIEWED', 'Вы уже оставили отзыв');
  if (!state.canReview) {
    throw conflict('REVIEW_CLOSED', 'Отзыв можно оставить в течение 14 дней после сделки');
  }
  const role = b.renterId === userId ? 'renter' : 'owner';
  const target = role === 'renter' ? b.ownerId : b.renterId;
  await prisma.$transaction(async (tx) => {
    await tx.review.create({
      data: {
        bookingId,
        authorId: userId,
        targetUserId: target,
        // Отзыв о вещи оставляет только арендатор.
        itemId: role === 'renter' ? b.itemId : null,
        role,
        rating: input.rating,
        text: input.text || null,
        photos: input.photos,
      },
    });
    await notify(tx, target, 'review.received', { bookingId, title: b.item.title });
  });
  const count = await prisma.review.count({ where: { bookingId } });
  if (count === 2) await publish(prisma, bookingId);
}

/** Раскрыть отзывы брони и пересчитать рейтинги затронутых. */
async function publish(prisma: PrismaClient, bookingId: string) {
  await prisma.review.updateMany({
    where: { bookingId, publishedAt: null },
    data: { publishedAt: new Date() },
  });
  const rows = await prisma.review.findMany({
    where: { bookingId },
    select: { targetUserId: true, itemId: true },
  });
  for (const r of rows) {
    await recalcUser(prisma, r.targetUserId);
    if (r.itemId) await recalcItem(prisma, r.itemId);
  }
}

/** Cron (SPEC § 8): отзывы, которым 14 дней, публикуются без пары. */
export async function publishStale(prisma: PrismaClient) {
  const rows = await prisma.review.findMany({
    where: { publishedAt: null, createdAt: { lt: new Date(Date.now() - REVIEW_WINDOW_MS) } },
    select: { bookingId: true },
    distinct: ['bookingId'],
    take: 200,
  });
  for (const r of rows) await publish(prisma, r.bookingId);
  return rows.length;
}

export async function recalcItem(prisma: PrismaClient, itemId: string) {
  const agg = await prisma.review.aggregate({
    where: { itemId, role: 'renter', publishedAt: { not: null } },
    _avg: { rating: true },
    _count: true,
  });
  await prisma.item.update({
    where: { id: itemId },
    data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count },
  });
}

/** Рейтинг и trust пользователя (SPEC § 4.4) по опубликованным отзывам и сделкам. */
export async function recalcUser(prisma: PrismaClient, userId: string) {
  const party = { OR: [{ ownerId: userId }, { renterId: userId }] };
  const [agg, deals, disputes, rented] = await Promise.all([
    prisma.review.aggregate({
      where: { targetUserId: userId, publishedAt: { not: null } },
      _avg: { rating: true },
      _count: true,
    }),
    prisma.booking.count({ where: { ...party, status: 'completed' } }),
    prisma.dispute.count({ where: { booking: party } }),
    // Вовремя ли арендатор возвращал: событие returned не позже дня после endAt.
    prisma.booking.findMany({
      where: { renterId: userId, status: 'completed' },
      select: { endAt: true, events: { where: { to: 'returned' }, select: { createdAt: true } } },
    }),
  ]);
  const late = rented.filter((b) =>
    b.events.some((e) => e.createdAt.getTime() > b.endAt.getTime() + 24 * 3_600_000),
  ).length;
  const avg = agg._avg.rating ?? 0;
  await prisma.user.update({
    where: { id: userId },
    data: {
      ratingAvg: avg,
      ratingCount: agg._count,
      dealsCount: deals,
      trustScore: trustScore({
        avgRating: avg,
        dealsCount: deals,
        onTimeReturnRate: rented.length ? 1 - late / rented.length : 1,
        disputeRate: deals ? disputes / deals : 0,
      }),
    },
  });
}
