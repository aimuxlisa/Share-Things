/**
 * Демо-данные (TASKS 3.5): 15 категорий, 20 пользователей + админ, 80 вещей,
 * 40 броней во всех статусах с историей, платежами, протоколами и отзывами.
 * Детерминированно (SEED), повторный запуск пересоздаёт те же данные.
 *
 * Запуск: npm run db:seed (локальная база должна быть запущена).
 */
import bcrypt from 'bcryptjs';
import { config } from 'dotenv';
import {
  calculatePrice,
  periodLabel,
  trustScore,
  type BookingStatus,
  type PriceBreakdown,
} from '@sharethings/shared';
import { LOCAL_DATABASE_URL } from '../src/lib/localDb';
import { Prisma } from '../src/generated/prisma/client';
import { createPrisma } from '../src/lib/prisma';
import { BADGES, CATEGORIES, REVIEW_TEXTS, TEMPLATES, USERS } from './seed-data';
import { CITY, COUNTS, DISTRICTS, SEED } from './seed.config';
import PHOTOS_JSON from './seed-photos.json' with { type: 'json' };

/** Фото вещей из Wikimedia Commons (свободные лицензии), подобраны по названию. */
const PHOTOS = PHOTOS_JSON as Record<string, { url: string; w: number; h: number; file: string }[]>;

config({ path: new URL('../../../.env', import.meta.url), quiet: true });

const url = process.env.DATABASE_URL || LOCAL_DATABASE_URL;

// Сиды стирают все таблицы — только для локальной базы, иначе нужен явный флаг.
const isLocal = /@(127\.0\.0\.1|localhost)[:/]/.test(url);
if (!isLocal && !process.argv.includes('--allow-remote')) {
  console.error(
    'Сиды очищают базу. DATABASE_URL указывает не на localhost — остановлено.\n' +
      'Если это ваша тестовая база (например, Neon dev), запустите: npm run db:seed -w @sharethings/api -- --allow-remote',
  );
  process.exit(1);
}

const prisma = createPrisma(url);

// ---------- Детерминированный генератор ----------

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
const between = (min: number, max: number) => min + rand() * (max - min);
const chance = (p: number) => rand() < p;

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** Начало текущих суток UTC + 10:00 — типичное время встречи. */
const today = new Date(new Date().setUTCHours(10, 0, 0, 0));
const at = (days: number, hours = 0) => new Date(today.getTime() + days * DAY + hours * HOUR);

/** Цены шаблонов заданы в ₽: переводим в сумы (≈150 сум за ₽), округляем до 1000 сум, храним в тийинах. */
const SUM_PER_RUB = 150;
const kop = (rub: number) => Math.round((rub * SUM_PER_RUB) / 1000) * 1000 * 100;
const big = (n: number) => BigInt(n);

// ---------- Очистка ----------

async function wipe() {
  const tables = Object.values(Prisma.ModelName)
    .map((name) => `"${name}"`)
    .join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

// ---------- Основная функция ----------

async function main() {
  await wipe();

  // Категории
  const categories = await Promise.all(
    CATEGORIES.map((c, position) =>
      prisma.category.create({
        data: { slug: c.slug, nameRu: c.ru, nameUz: c.uz, nameEn: c.en, icon: c.icon, position },
      }),
    ),
  );
  const catBySlug = new Map(categories.map((c) => [c.slug, c]));

  // Пользователи: 20 демо + админ. Пароль `secret123` — только в локальной базе:
  // на удалённой базе известный пароль администратора был бы дырой.
  const passwordHash = isLocal ? await bcrypt.hash('secret123', 10) : null;
  const admin = await prisma.user.create({
    data: {
      name: 'Админ ShareThings',
      email: 'admin@demo.sharethings.uz',
      role: 'admin',
      city: CITY,
      passwordHash,
    },
  });
  const users = [];
  for (const u of USERS.slice(0, COUNTS.users)) {
    const created = await prisma.user.create({
      data: {
        name: u.name,
        email: `${u.email}@demo.sharethings.uz`,
        bio: u.bio,
        city: CITY,
        passwordHash,
        responseMinutesMedian: Math.round(between(5, 180)),
        createdAt: at(-Math.round(between(60, 400))),
      },
    });
    users.push(created);
  }
  await prisma.verification.createMany({
    data: users.flatMap((u, i) => [
      { userId: u.id, type: 'email' as const },
      ...(i % 3 !== 0 ? [{ userId: u.id, type: 'telegram' as const }] : []),
      ...(i % 4 === 0 ? [{ userId: u.id, type: 'phone' as const }] : []),
    ]),
  });

  // Вещи: шаблоны по кругу категорий, владельцы — случайные пользователи
  const queue = CATEGORIES.flatMap((c) => TEMPLATES[c.slug]!.map((t) => ({ slug: c.slug, t })));
  const items = [];
  for (let i = 0; i < COUNTS.items; i++) {
    const { slug, t } = queue[i % queue.length]!;
    const d = pick(DISTRICTS);
    const k = between(0.85, 1.2);
    const pricePerDay = kop(t.day * k);
    const value = kop(t.value);
    const status = i < 3 ? 'draft' : i < 5 ? 'paused' : 'active';
    const item = await prisma.item.create({
      data: {
        ownerId: pick(users).id,
        categoryId: catBySlug.get(slug)!.id,
        title: t.title,
        description: `${t.about[0]!.toUpperCase()}${t.about.slice(1)}. Отдаю чистым и проверенным, покажу как пользоваться при встрече. Возврат — в том же состоянии.`,
        condition: pick(['new', 'like_new', 'good', 'good', 'fair'] as const),
        pricePerHour: t.hour ? big(kop(t.hour * k)) : null,
        pricePerDay: big(pricePerDay),
        weekDiscountPct: pick([0, 5, 10, 15]),
        monthDiscountPct: pick([0, 10, 20, 25]),
        // 80 % вещей с залогом 25–40 % стоимости, остальные — залог по умолчанию (30 %, D-17).
        deposit: chance(0.8) ? big(kop(t.value * between(0.25, 0.4))) : null,
        estimatedValue: big(value),
        minDays: 1,
        maxDays: pick([7, 14, 30, 30]),
        instantBook: chance(0.3),
        rules: chance(0.5) ? 'Без курения. Вернуть чистым. Передача у метро или у подъезда.' : null,
        lat: d.lat + between(-0.012, 0.012),
        lng: d.lng + between(-0.015, 0.015),
        areaLabel: d.name,
        // Демо-модель для 3D-превью (TASKS 18.4) — у инструментов.
        model3dUrl: slug === 'tools' ? '/models/drill.glb' : null,
        status,
        viewsCount: Math.round(between(5, 900)),
        createdAt: at(-Math.round(between(1, 90))),
      },
    });
    const pics = PHOTOS[t.title] ?? [];
    if (pics.length) {
      await prisma.itemPhoto.createMany({
        data: pics.map((ph, position) => ({
          itemId: item.id,
          url: ph.url,
          width: ph.w,
          height: ph.h,
          position,
        })),
      });
    }
    items.push({ ...item, tpl: t });
  }

  // Брони: по одной на разные активные вещи — пересечений нет по построению
  const plan: BookingStatus[] = [
    ...Array<BookingStatus>(50).fill('completed'),
    ...Array<BookingStatus>(5).fill('pending'),
    ...Array<BookingStatus>(3).fill('approved'),
    ...Array<BookingStatus>(3).fill('paid'),
    ...Array<BookingStatus>(3).fill('handed_over'),
    ...Array<BookingStatus>(2).fill('returned'),
    ...Array<BookingStatus>(3).fill('disputed'),
    ...Array<BookingStatus>(2).fill('rejected'),
    ...Array<BookingStatus>(3).fill('cancelled'),
    ...Array<BookingStatus>(2).fill('expired'),
  ].slice(0, COUNTS.bookings);

  const PATHS: Record<BookingStatus, BookingStatus[]> = {
    pending: ['pending'],
    approved: ['pending', 'approved'],
    paid: ['pending', 'approved', 'paid'],
    handed_over: ['pending', 'approved', 'paid', 'handed_over'],
    returned: ['pending', 'approved', 'paid', 'handed_over', 'returned'],
    completed: ['pending', 'approved', 'paid', 'handed_over', 'returned', 'completed'],
    disputed: ['pending', 'approved', 'paid', 'handed_over', 'returned', 'disputed'],
    rejected: ['pending', 'rejected'],
    cancelled: ['pending', 'approved', 'cancelled'],
    expired: ['pending', 'expired'],
  };

  /** Когда начинается аренда относительно сегодня, по итоговому статусу. */
  const startOffset = (s: BookingStatus): number => {
    switch (s) {
      case 'completed':
        return -Math.round(between(10, 80));
      case 'returned':
      case 'disputed':
        return -Math.round(between(3, 6));
      case 'handed_over':
        return -1;
      case 'paid':
      case 'approved':
      case 'pending':
        return Math.round(between(2, 20));
      default:
        return Math.round(between(-30, 10));
    }
  };

  const active = items.filter((i) => i.status === 'active');
  const completedByUser = new Map<string, number>();
  const disputesByUser = new Map<string, number>();

  for (let n = 0; n < plan.length; n++) {
    const status = plan[n]!;
    const item = active[n]!;
    const renter = pick(users.filter((u) => u.id !== item.ownerId));
    const days = Math.round(between(1, status === 'completed' ? 9 : 4));
    const startAt = at(startOffset(status));
    const endAt = new Date(startAt.getTime() + days * DAY);
    const promo = n % 9 === 0 ? { percent: 10 } : null;

    const price: PriceBreakdown = calculatePrice(
      {
        pricePerHour: item.pricePerHour === null ? null : Number(item.pricePerHour),
        pricePerDay: Number(item.pricePerDay),
        weekDiscountPct: item.weekDiscountPct,
        monthDiscountPct: item.monthDiscountPct,
        deposit: item.deposit === null ? null : Number(item.deposit),
        estimatedValue: Number(item.estimatedValue),
      },
      { start: startAt, end: endAt },
      { promo },
    );

    const createdAt = new Date(Math.min(startAt.getTime() - 3 * DAY, Date.now() - HOUR));
    const path = PATHS[status];
    const booking = await prisma.booking.create({
      data: {
        itemId: item.id,
        renterId: renter.id,
        ownerId: item.ownerId,
        startAt,
        endAt,
        status,
        priceBreakdown: {
          ...Object.fromEntries(Object.entries(price).map(([k, v]) => [k, String(v)])),
          periodLabel: periodLabel(price.unitType, price.units),
        },
        rent: big(price.rent),
        commission: big(price.commission),
        deposit: big(price.deposit),
        total: big(price.total),
        message: chance(0.6) ? 'Здравствуйте! Можно забрать утром? Верну в срок.' : null,
        expiresAt: status === 'pending' ? new Date(Date.now() + 20 * HOUR) : null,
        createdAt,
        events: {
          create: path.map((to, i) => ({
            from: i === 0 ? null : path[i - 1]!,
            to,
            actorId:
              to === 'pending' || to === 'cancelled'
                ? renter.id
                : to === 'approved' || to === 'rejected'
                  ? item.ownerId
                  : null,
            createdAt: new Date(createdAt.getTime() + i * 6 * HOUR),
          })),
        },
      },
    });

    // Платежи: аренда и холд залога после оплаты
    if (path.includes('paid')) {
      const finished = status === 'completed';
      await prisma.payment.createMany({
        data: [
          {
            bookingId: booking.id,
            provider: 'mock',
            providerPaymentId: `seed-rent-${n}`,
            kind: 'rent' as const,
            amount: big(price.total),
            status: 'succeeded' as const,
            idempotenceKey: `seed-rent-${n}`,
          },
          ...(price.deposit > 0
            ? [
                {
                  bookingId: booking.id,
                  provider: 'mock',
                  providerPaymentId: `seed-hold-${n}`,
                  kind: 'deposit_hold' as const,
                  amount: big(price.deposit),
                  status: finished ? ('canceled' as const) : ('waiting_capture' as const),
                  idempotenceKey: `seed-hold-${n}`,
                },
              ]
            : []),
        ],
      });
    }

    // Протоколы выдачи и возврата
    if (path.includes('handed_over')) {
      const checklist = { 'Комплектность проверена': true, 'Повреждений нет': true };
      await prisma.handoverProtocol.create({
        data: {
          bookingId: booking.id,
          kind: 'handover',
          photos: [],
          checklist,
          confirmedByOwnerAt: startAt,
          confirmedByRenterAt: startAt,
          createdAt: startAt,
        },
      });
      if (path.includes('returned')) {
        await prisma.handoverProtocol.create({
          data: {
            bookingId: booking.id,
            kind: 'return',
            photos: [],
            checklist:
              status === 'disputed'
                ? { 'Комплектность проверена': true, 'Повреждений нет': false }
                : checklist,
            note: status === 'disputed' ? 'Царапина на корпусе, раньше её не было.' : null,
            confirmedByOwnerAt: endAt,
            confirmedByRenterAt: endAt,
            createdAt: endAt,
          },
        });
      }
    }

    if (status === 'disputed') {
      disputesByUser.set(renter.id, (disputesByUser.get(renter.id) ?? 0) + 1);
      await prisma.dispute.create({
        data: {
          bookingId: booking.id,
          openedById: item.ownerId,
          reason: 'При возврате обнаружена царапина на корпусе, на фото выдачи её нет.',
          createdAt: endAt,
        },
      });
    }

    // Завершённые: выплата владельцу и отзывы обеих сторон
    if (status === 'completed') {
      completedByUser.set(renter.id, (completedByUser.get(renter.id) ?? 0) + 1);
      completedByUser.set(item.ownerId, (completedByUser.get(item.ownerId) ?? 0) + 1);
      await prisma.payout.create({
        data: {
          ownerId: item.ownerId,
          bookingId: booking.id,
          amount: big(price.rent),
          status: 'paid',
          createdAt: endAt,
        },
      });
      const renterRating = chance(0.8) ? 5 : 4;
      const published = new Date(endAt.getTime() + DAY);
      await prisma.review.createMany({
        data: [
          {
            bookingId: booking.id,
            authorId: renter.id,
            targetUserId: item.ownerId,
            itemId: item.id,
            role: 'renter',
            rating: renterRating,
            text: pick(renterRating === 5 ? REVIEW_TEXTS.good : REVIEW_TEXTS.ok),
            publishedAt: published,
            createdAt: published,
          },
          {
            bookingId: booking.id,
            authorId: item.ownerId,
            targetUserId: renter.id,
            role: 'owner',
            rating: chance(0.9) ? 5 : 4,
            text: pick(REVIEW_TEXTS.renterAboutOwner),
            publishedAt: published,
            createdAt: published,
          },
        ],
      });
    }

    // Чат по брони для живых статусов
    if (!['rejected', 'expired'].includes(status)) {
      await prisma.conversation.create({
        data: {
          itemId: item.id,
          bookingId: booking.id,
          lastMessageAt: new Date(createdAt.getTime() + 2 * HOUR),
          participants: { create: [{ userId: renter.id }, { userId: item.ownerId }] },
          messages: {
            create: [
              {
                senderId: renter.id,
                text: 'Здравствуйте! Вещь свободна на эти даты?',
                createdAt: createdAt,
              },
              {
                senderId: item.ownerId,
                text: 'Да, свободна. Удобно встретиться у метро?',
                createdAt: new Date(createdAt.getTime() + HOUR),
              },
              {
                isSystem: true,
                text: `Бронь № ${booking.number}: ${status}`,
                createdAt: new Date(createdAt.getTime() + 2 * HOUR),
              },
            ],
          },
        },
      });
    }
  }

  // Рейтинги вещей и пользователей из опубликованных отзывов
  for (const item of items) {
    const agg = await prisma.review.aggregate({
      where: { itemId: item.id, publishedAt: { not: null } },
      _avg: { rating: true },
      _count: true,
    });
    if (agg._count > 0) {
      await prisma.item.update({
        where: { id: item.id },
        data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count },
      });
    }
  }
  for (const user of users) {
    const agg = await prisma.review.aggregate({
      where: { targetUserId: user.id, publishedAt: { not: null } },
      _avg: { rating: true },
      _count: true,
    });
    const deals = completedByUser.get(user.id) ?? 0;
    const disputes = disputesByUser.get(user.id) ?? 0;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        ratingAvg: agg._avg.rating ?? 0,
        ratingCount: agg._count,
        dealsCount: deals,
        trustScore: trustScore({
          avgRating: agg._avg.rating ?? 0,
          dealsCount: deals,
          onTimeReturnRate: 1,
          disputeRate: deals + disputes > 0 ? disputes / (deals + disputes) : 0,
        }),
      },
    });
  }

  // Избранное, промокоды, бейджи
  await prisma.favorite.createMany({
    data: users.slice(0, 10).flatMap((u, i) =>
      active
        .slice(i * 3, i * 3 + 3)
        .filter((it) => it.ownerId !== u.id)
        .map((it) => ({ userId: u.id, itemId: it.id })),
    ),
  });
  await prisma.promoCode.createMany({
    data: [
      { code: 'WELCOME10', percent: 10, maxUses: 1000 },
      { code: 'SAVE50K', amount: big(5_000_000), maxUses: 200 },
    ],
  });
  const badges = await Promise.all(BADGES.map((b) => prisma.badge.create({ data: b })));
  const firstDeal = badges.find((b) => b.slug === 'first-deal')!;
  await prisma.userBadge.createMany({
    data: [...completedByUser.keys()].map((userId) => ({ userId, badgeId: firstDeal.id })),
  });

  await prisma.auditLog.create({
    data: { adminId: admin.id, action: 'seed', target: 'database', payload: { seed: SEED } },
  });

  const [u, it, b] = await Promise.all([
    prisma.user.count(),
    prisma.item.count(),
    prisma.booking.groupBy({ by: ['status'], _count: true }),
  ]);
  console.log(`Готово: ${u} пользователей, ${it} вещей, ${categories.length} категорий.`);
  console.log('Брони по статусам:', Object.fromEntries(b.map((r) => [r.status, r._count]).sort()));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
