import { BOOST, nextBoostAt, PREMIUM_PLANS } from '@sharethings/shared';
import type { PrismaClient } from '../../generated/prisma/client';
import { AppError, conflict, notFound } from '../../lib/errors';
import { planOf } from '../../lib/plan';

const DAY = 86_400_000;

/** Действующая подписка (оплачена и не истекла) или null. */
export async function activeSubscription(prisma: PrismaClient, userId: string, now = new Date()) {
  return prisma.subscription.findFirst({
    where: { userId, status: 'active', currentPeriodEnd: { gt: now } },
    orderBy: { currentPeriodEnd: 'desc' },
  });
}

/** Ответ GET /subscription/me. */
export async function subscriptionView(prisma: PrismaClient, userId: string, now = new Date()) {
  const sub = await activeSubscription(prisma, userId, now);
  if (!sub) return { plan: 'free' as const, subscription: null };
  return {
    plan: 'premium' as const,
    subscription: {
      id: sub.id,
      plan: sub.plan,
      currentPeriodEnd: sub.currentPeriodEnd.toISOString(),
      // Продлится сам, только если карта сохранена и подписку не отменяли.
      autoRenew: !sub.canceledAt && !!sub.paymentMethodId,
      canceledAt: sub.canceledAt?.toISOString() ?? null,
    },
  };
}

/**
 * Успешная оплата подписки (TASKS 16.2, 16.6): период продлевается от текущего конца,
 * если он ещё не наступил, иначе от сейчас. Повторно не вызывается — Payments.apply
 * обрабатывает смену статуса платежа один раз.
 */
export async function activateSubscription(
  prisma: PrismaClient,
  subscriptionId: string,
  paymentMethodId?: string,
  now = new Date(),
) {
  const sub = await prisma.subscription.findUnique({ where: { id: subscriptionId } });
  if (!sub) return;
  const base = sub.status === 'active' && sub.currentPeriodEnd > now ? sub.currentPeriodEnd : now;
  await prisma.subscription.update({
    where: { id: sub.id },
    data: {
      status: 'active',
      currentPeriodEnd: new Date(base.getTime() + PREMIUM_PLANS[sub.plan].days * DAY),
      ...(paymentMethodId && { paymentMethodId }),
    },
  });
}

/** Оплата не прошла: новая подписка не начинается, просроченная при продлении — истекает. */
export async function failSubscriptionPayment(
  prisma: PrismaClient,
  subscriptionId: string,
  now = new Date(),
) {
  await prisma.subscription.updateMany({
    where: {
      id: subscriptionId,
      OR: [{ status: 'pending' }, { status: 'active', currentPeriodEnd: { lte: now } }],
    },
    data: { status: 'expired' },
  });
}

/** Отмена (TASKS 16.6): Premium действует до конца оплаченного периода, автопродления нет. */
export async function cancelSubscription(prisma: PrismaClient, userId: string) {
  const sub = await activeSubscription(prisma, userId);
  if (!sub) throw notFound('Активной подписки нет');
  if (!sub.canceledAt) {
    await prisma.subscription.update({ where: { id: sub.id }, data: { canceledAt: new Date() } });
  }
  return subscriptionView(prisma, userId);
}

/** Вернуть автопродление до конца периода. */
export async function resumeSubscription(prisma: PrismaClient, userId: string) {
  const sub = await activeSubscription(prisma, userId);
  if (!sub) throw notFound('Активной подписки нет');
  if (!sub.paymentMethodId) {
    throw conflict(
      'NO_PAYMENT_METHOD',
      'Карта не сохранена — оформите подписку заново после окончания',
    );
  }
  await prisma.subscription.update({ where: { id: sub.id }, data: { canceledAt: null } });
  return subscriptionView(prisma, userId);
}

const premiumRequired = () => new AppError(403, 'PREMIUM_REQUIRED', 'Доступно с Premium');

/** Поднятие объявления (TASKS 16.4): сутки выше в выдаче, не чаще раза в неделю. */
export async function boostItem(
  prisma: PrismaClient,
  userId: string,
  itemId: string,
  now = new Date(),
) {
  if ((await planOf(prisma, userId)) !== 'premium') throw premiumRequired();
  const item = await prisma.item.findFirst({
    where: { id: itemId, ownerId: userId },
    select: { id: true, status: true, boostedUntil: true },
  });
  if (!item) throw notFound('Объявление не найдено');
  if (item.status !== 'active')
    throw conflict('NOT_ACTIVE', 'Поднять можно только опубликованное объявление');
  const next = nextBoostAt(item.boostedUntil, now);
  if (next) {
    throw conflict(
      'BOOST_COOLDOWN',
      `Поднять снова можно ${next.toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`,
    );
  }
  const boostedUntil = new Date(now.getTime() + BOOST.durationMs);
  await prisma.item.update({ where: { id: item.id }, data: { boostedUntil } });
  return {
    boostedUntil: boostedUntil.toISOString(),
    nextBoostAt: nextBoostAt(boostedUntil, now)?.toISOString() ?? null,
  };
}

const DEAL_STATUSES = ['paid', 'handed_over', 'returned', 'completed', 'disputed'] as const;

/**
 * Воронка Premium (TASKS 16.5): просмотры → запросы → сделки по каждой вещи
 * и дни недели, в которые чаще всего начинаются аренды.
 */
export async function ownerFunnel(prisma: PrismaClient, userId: string) {
  if ((await planOf(prisma, userId)) !== 'premium') throw premiumRequired();
  const [items, groups, deals] = await Promise.all([
    prisma.item.findMany({
      where: { ownerId: userId, status: { not: 'blocked' } },
      select: { id: true, title: true, viewsCount: true },
      orderBy: { viewsCount: 'desc' },
    }),
    prisma.booking.groupBy({
      by: ['itemId', 'status'],
      where: { ownerId: userId },
      _count: { _all: true },
    }),
    prisma.booking.findMany({
      where: { ownerId: userId, status: { in: [...DEAL_STATUSES] } },
      select: { startAt: true },
    }),
  ]);

  const rows = items.map((i) => {
    const mine = groups.filter((g) => g.itemId === i.id);
    const requests = mine.reduce((s, g) => s + g._count._all, 0);
    const done = mine
      .filter((g) => (DEAL_STATUSES as readonly string[]).includes(g.status))
      .reduce((s, g) => s + g._count._all, 0);
    return { itemId: i.id, title: i.title, views: i.viewsCount, requests, deals: done };
  });

  // 0 — понедельник … 6 — воскресенье.
  const weekdays = Array.from({ length: 7 }, () => 0);
  for (const d of deals) {
    const k = (d.startAt.getUTCDay() + 6) % 7;
    weekdays[k] = (weekdays[k] ?? 0) + 1;
  }

  return { items: rows, weekdays };
}
