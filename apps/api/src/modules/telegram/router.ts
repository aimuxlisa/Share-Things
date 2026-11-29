import { timingSafeEqual } from 'node:crypto';
import { formatMoney } from '@sharethings/shared';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { BookingStatus, PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { AppError, notConfigured, parse } from '../../lib/errors';
import { applyEvent } from '../bookings/service';
import { createLinkToken, readLinkToken } from './link';

const tgId = z.coerce.number().int().positive();

/** Бот ходит сюда с общим секретом BOT_API_SECRET; база — только у API. */
function botOnly(env: Env): RequestHandler {
  return (req, _res, next) => {
    const secret = env.BOT_API_SECRET;
    if (!secret) return next(notConfigured('Бот'));
    const got = Buffer.from(String(req.get('X-Bot-Secret') ?? ''));
    const want = Buffer.from(secret);
    const ok = got.length === want.length && timingSafeEqual(got, want);
    next(ok ? undefined : new AppError(401, 'UNAUTHORIZED', 'Неверный секрет бота'));
  };
}

const ACTIVE: Partial<Record<BookingStatus, string>> = {
  pending: 'ждёт ответа владельца',
  approved: 'ждёт оплаты',
  paid: 'оплачена',
  handed_over: 'вещь у арендатора',
  returned: 'проверка возврата',
  disputed: 'спор',
};

/** Ссылка привязки для сайта: POST /telegram/link (TASKS 13.2). */
export function telegramLinkRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.post('/link', requireAuth(prisma, env.JWT_ACCESS_SECRET), (req, res) => {
    if (!env.TELEGRAM_BOT_USERNAME) throw notConfigured('Бот');
    const token = createLinkToken(currentUser(req).id, env.JWT_ACCESS_SECRET);
    res.json({ data: { url: `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=link_${token}` } });
  });
  return r;
}

/** Внутренний API бота: привязка, «Мои брони», кнопки брони, inline-поиск. */
export function botRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.use(botOnly(env));

  const userByChat = (id: number) =>
    prisma.user.findUnique({ where: { telegramChatId: BigInt(id) }, select: { id: true } });

  r.post('/link', async (req, res) => {
    const body = parse(z.object({ tgId, token: z.string().max(64) }), req.body);
    const userId = readLinkToken(body.token, env.JWT_ACCESS_SECRET);
    if (!userId) {
      throw new AppError(400, 'LINK_INVALID', 'Ссылка устарела. Получите новую в настройках.');
    }
    // Чат мог быть привязан к другому аккаунту — переносим.
    const [, u] = await prisma.$transaction([
      prisma.user.updateMany({
        where: { telegramChatId: BigInt(body.tgId), id: { not: userId } },
        data: { telegramChatId: null },
      }),
      prisma.user.update({
        where: { id: userId },
        data: { telegramChatId: BigInt(body.tgId) },
        select: { name: true },
      }),
    ]);
    res.json({ data: { name: u.name } });
  });

  r.get('/my', async (req, res) => {
    const user = await userByChat(tgId.parse(req.query.tgId));
    if (!user) return void res.json({ data: { linked: false, bookings: [] } });
    const rows = await prisma.booking.findMany({
      where: {
        OR: [{ ownerId: user.id }, { renterId: user.id }],
        status: { in: Object.keys(ACTIVE) as BookingStatus[] },
      },
      orderBy: { startAt: 'asc' },
      take: 10,
      select: {
        id: true,
        status: true,
        ownerId: true,
        startAt: true,
        item: { select: { title: true } },
      },
    });
    res.json({
      data: {
        linked: true,
        bookings: rows.map((b) => ({
          id: b.id,
          title: b.item.title,
          status: ACTIVE[b.status],
          startAt: b.startAt.toISOString(),
          canAnswer: b.status === 'pending' && b.ownerId === user.id,
        })),
      },
    });
  });

  // AC-10: действие от имени пользователя, привязанного к этому чату.
  // applyEvent сам проверит, что это владелец (иначе 403/404), и статус (иначе 409).
  r.post('/booking-action', async (req, res) => {
    const body = parse(
      z.object({ tgId, bookingId: z.string().max(40), action: z.enum(['approve', 'reject']) }),
      req.body,
    );
    const user = await userByChat(body.tgId);
    if (!user) throw new AppError(403, 'NOT_LINKED', 'Чат не привязан к аккаунту ShareThings');
    const status = await applyEvent(prisma, body.bookingId, body.action, { userId: user.id });
    res.json({ data: { status } });
  });

  r.get('/search', async (req, res) => {
    const q = z
      .string()
      .trim()
      .max(64)
      .parse(req.query.q ?? '');
    const items = await prisma.item.findMany({
      where: { status: 'active', ...(q && { title: { contains: q, mode: 'insensitive' } }) },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        title: true,
        pricePerDay: true,
        photos: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
      },
    });
    res.json({
      data: items.map((i) => ({
        id: i.id,
        title: i.title,
        price: `${formatMoney(Number(i.pricePerDay))} / день`,
        photoUrl: i.photos[0]?.url ?? null,
      })),
    });
  });

  return r;
}
