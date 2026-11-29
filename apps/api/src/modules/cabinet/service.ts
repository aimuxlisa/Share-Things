import type { PrismaClient } from '../../generated/prisma/client';

const DAY = 86_400_000;

/** Месяцы YYYY-MM за последние `count` месяцев, включая текущий. */
export function lastMonths(now: Date, count: number): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

/** Уровни доверия (TASKS 15.6): порог завершённых аренд. */
export function trustLevel(completed: number): { name: string; next: number | null } {
  const levels = [
    { name: 'Новичок', min: 0 },
    { name: 'Знакомый', min: 1 },
    { name: 'Надёжный', min: 5 },
    { name: 'Проверенный', min: 10 },
  ];
  const idx = levels.reduce((best, l, i) => (completed >= l.min ? i : best), 0);
  const cur = levels[idx] ?? levels[0]!;
  const next = levels[idx + 1];
  return { name: cur.name, next: next ? next.min : null };
}

/** Кабинет арендатора (TASKS 15.1): активная аренда, брони, залог, платежи. */
export async function renterCabinet(prisma: PrismaClient, userId: string, now = new Date()) {
  const [bookings, favorites, payments] = await Promise.all([
    prisma.booking.findMany({
      where: { renterId: userId },
      orderBy: { startAt: 'desc' },
      take: 50,
      select: {
        id: true,
        number: true,
        status: true,
        startAt: true,
        endAt: true,
        total: true,
        deposit: true,
        item: { select: { id: true, title: true, estimatedValue: true } },
      },
    }),
    prisma.favorite.count({ where: { userId } }),
    prisma.payment.findMany({
      where: { booking: { renterId: userId } },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        kind: true,
        status: true,
        amount: true,
        createdAt: true,
        bookingId: true,
      },
    }),
  ]);
  const completed = bookings.filter((b) => b.status === 'completed');
  const reviewed = await prisma.review.findMany({
    where: { authorId: userId, bookingId: { in: completed.map((b) => b.id) } },
    select: { bookingId: true },
  });
  const reviewedIds = new Set(reviewed.map((r) => r.bookingId));
  // Экономия: разница между оценочной стоимостью вещи и суммой аренды, но не меньше нуля.
  const savedKopecks = completed.reduce(
    (s, b) => s + Math.max(0, Number(b.item.estimatedValue) - Number(b.total)),
    0,
  );
  const level = trustLevel(completed.length);

  const active = bookings.find((b) => b.status === 'handed_over') ?? null;
  const paidStatuses = ['paid', 'handed_over', 'returned', 'completed', 'disputed'];
  const spent = bookings
    .filter((b) => paidStatuses.includes(b.status))
    .reduce((s, b) => s + Number(b.total), 0);
  const depositHeld = bookings
    .filter((b) => ['paid', 'handed_over'].includes(b.status))
    .reduce((s, b) => s + Number(b.deposit), 0);

  return {
    activeRental: active && {
      id: active.id,
      number: active.number,
      itemTitle: active.item.title,
      endAt: active.endAt.toISOString(),
      secondsLeft: Math.max(0, Math.floor((active.endAt.getTime() - now.getTime()) / 1000)),
    },
    stats: { favorites: favorites, spentKopecks: spent, depositHeldKopecks: depositHeld },
    reviewsToLeave: completed.filter((b) => !reviewedIds.has(b.id)).length,
    payments: payments.map((p) => ({
      id: p.id,
      kind: p.kind,
      status: p.status,
      amountKopecks: Number(p.amount),
      createdAt: p.createdAt.toISOString(),
      bookingId: p.bookingId,
    })),
    // Геймификация (TASKS 15.6): уровень доверия по числу завершённых аренд, экономия без выдуманных коэффициентов.
    gamification: {
      level: level.name,
      nextLevelAt: level.next,
      completedRentals: completed.length,
      savedKopecks,
    },
    bookings: bookings.slice(0, 20).map((b) => ({
      id: b.id,
      number: b.number,
      status: b.status,
      itemId: b.item.id,
      itemTitle: b.item.title,
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      totalKopecks: Number(b.total),
      depositKopecks: Number(b.deposit),
    })),
  };
}

/** Кабинет владельца — обзор (TASKS 15.2, 15.3): KPI, график по месяцам, доход по вещам. */
export async function ownerCabinet(prisma: PrismaClient, userId: string, now = new Date()) {
  const months = lastMonths(now, 12);
  const since = new Date(`${months[0]}-01T00:00:00Z`);

  const [items, bookings, reviews, requests] = await Promise.all([
    prisma.item.findMany({
      where: { ownerId: userId, status: { in: ['active', 'paused'] } },
      select: { id: true, title: true, ratingAvg: true, ratingCount: true, status: true },
    }),
    prisma.booking.findMany({
      // Верхняя граница — начало следующего месяца: будущие даты не попадают ни в график, ни в «по вещам».
      where: {
        ownerId: userId,
        status: 'completed',
        endAt: {
          gte: since,
          lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
        },
      },
      select: { endAt: true, rent: true, itemId: true, startAt: true },
    }),
    prisma.review.findMany({
      where: { targetUserId: userId, role: 'renter', publishedAt: { not: null } },
      select: { rating: true },
    }),
    prisma.booking.findMany({
      where: { ownerId: userId, status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: 20,
      select: {
        id: true,
        number: true,
        startAt: true,
        endAt: true,
        total: true,
        createdAt: true,
        item: { select: { id: true, title: true } },
        renter: { select: { id: true, name: true } },
      },
    }),
  ]);

  const byMonth = new Map(months.map((m) => [m, 0]));
  const byItem = new Map<
    string,
    { itemId: string; title: string; incomeKopecks: number; bookings: number }
  >();
  for (const b of bookings) {
    const m = b.endAt.toISOString().slice(0, 7);
    byMonth.set(m, (byMonth.get(m) ?? 0) + Number(b.rent));
    const row = byItem.get(b.itemId) ?? {
      itemId: b.itemId,
      title: items.find((i) => i.id === b.itemId)?.title ?? 'Вещь',
      incomeKopecks: 0,
      bookings: 0,
    };
    row.incomeKopecks += Number(b.rent);
    row.bookings += 1;
    byItem.set(b.itemId, row);
  }

  const thisMonth = months[months.length - 1] ?? '';
  const incomeMonth = byMonth.get(thisMonth) ?? 0;

  // Загрузка: занятые дни текущего месяца / (дни месяца × активные вещи).
  const monthStart = new Date(`${thisMonth}-01T00:00:00Z`).getTime();
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).getTime();
  const daysInMonth = Math.round((monthEnd - monthStart) / DAY);
  const activeItems = items.filter((i) => i.status === 'active').length;
  const occupiedDays = bookings
    .filter((b) => b.startAt.getTime() < monthEnd && b.endAt.getTime() >= monthStart)
    .reduce((s, b) => {
      const from = Math.max(b.startAt.getTime(), monthStart);
      const to = Math.min(b.endAt.getTime(), monthEnd);
      return s + Math.max(0, Math.ceil((to - from) / DAY));
    }, 0);
  const occupancyPct =
    activeItems > 0
      ? Math.min(100, Math.round((occupiedDays / (daysInMonth * activeItems)) * 100))
      : 0;

  const rated = items.filter((i) => i.ratingCount > 0);
  const ratingCount = reviews.length;
  const ratingAvg = ratingCount
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / ratingCount) * 10) / 10
    : null;

  return {
    kpi: {
      incomeMonthKopecks: incomeMonth,
      occupancyPct,
      ratingAvg,
      ratingCount,
      activeItems,
      itemsRated: rated.length,
      responseMinutes: await responseMinutesMedian(prisma, userId, now),
    },
    byMonth: months.map((m) => ({ month: m, incomeKopecks: byMonth.get(m) ?? 0 })),
    byItem: [...byItem.values()].sort((a, b) => b.incomeKopecks - a.incomeKopecks),
    requests: requests.map((r) => ({
      id: r.id,
      number: r.number,
      itemId: r.item.id,
      itemTitle: r.item.title,
      renterName: r.renter.name,
      startAt: r.startAt.toISOString(),
      endAt: r.endAt.toISOString(),
      totalKopecks: Number(r.total),
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/** Календарь владельца (TASKS 15.4): брони всех вещей на ближайшие `days` дней. */
export async function ownerCalendar(
  prisma: PrismaClient,
  userId: string,
  days: number,
  now = new Date(),
) {
  const to = new Date(now.getTime() + days * DAY);
  const rows = await prisma.booking.findMany({
    where: {
      ownerId: userId,
      status: { in: ['pending', 'approved', 'paid', 'handed_over'] },
      startAt: { lt: to },
      endAt: { gte: now },
    },
    orderBy: { startAt: 'asc' },
    take: 200,
    select: {
      id: true,
      number: true,
      status: true,
      startAt: true,
      endAt: true,
      item: { select: { id: true, title: true } },
    },
  });
  return rows.map((b) => ({
    id: b.id,
    number: b.number,
    status: b.status,
    itemId: b.item.id,
    itemTitle: b.item.title,
    startAt: b.startAt.toISOString(),
    endAt: b.endAt.toISOString(),
  }));
}

/**
 * Медиана времени ответа владельца в минутах (TASKS 15.2): от сообщения арендатора
 * до первого ответа владельца в той же переписке. Только за 90 дней. null — данных нет.
 */
export async function responseMinutesMedian(
  prisma: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<number | null> {
  const since = new Date(now.getTime() - 90 * DAY);
  const convs = await prisma.conversation.findMany({
    where: {
      lastMessageAt: { gte: since },
      OR: [{ booking: { ownerId: userId } }, { item: { ownerId: userId } }],
    },
    take: 100,
    select: {
      messages: {
        where: { isSystem: false, createdAt: { gte: since } },
        orderBy: { createdAt: 'asc' },
        take: 300,
        select: { senderId: true, createdAt: true },
      },
    },
  });
  const deltas: number[] = [];
  for (const c of convs) {
    // Ждём первое сообщение арендатора (не владельца), затем первый ответ владельца.
    let waitingSince: number | null = null;
    for (const m of c.messages) {
      const t = m.createdAt.getTime();
      if (m.senderId === userId) {
        if (waitingSince !== null) {
          deltas.push((t - waitingSince) / 60_000);
          waitingSince = null;
        }
      } else if (waitingSince === null) {
        waitingSince = t;
      }
    }
  }
  if (deltas.length === 0) return null;
  deltas.sort((a, b) => a - b);
  const mid = Math.floor(deltas.length / 2);
  const hi = deltas[mid] ?? 0;
  const median = deltas.length % 2 ? hi : ((deltas[mid - 1] ?? 0) + hi) / 2;
  return Math.round(median);
}
