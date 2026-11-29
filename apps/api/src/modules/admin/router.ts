import { Router } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth, requireRole } from '../../lib/auth';
import { conflict, notFound, parse } from '../../lib/errors';

const DAY = 86_400_000;
const DEAL = ['paid', 'handed_over', 'returned', 'completed', 'disputed'] as const;

const id = (v: unknown) => z.string().min(1).max(64).parse(v);

/** Ключ дня в UTC: YYYY-MM-DD. */
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

const categorySchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{2,40}$/, 'Латиница, цифры и дефис'),
  nameRu: z.string().trim().min(2).max(60),
  nameUz: z.string().trim().min(2).max(60),
  nameEn: z.string().trim().min(2).max(60),
  icon: z.string().trim().min(1).max(40),
  position: z.number().int().min(0).max(1000).default(0),
});

const promoSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,24}$/, 'Латиница и цифры, 3–24 символа'),
    percent: z.number().int().min(1).max(90).nullable().default(null),
    /** Копейки. */
    amount: z.number().int().min(100).nullable().default(null),
    validTo: z.coerce.date().nullable().default(null),
    maxUses: z.number().int().min(1).nullable().default(null),
  })
  .refine((p) => (p.percent === null) !== (p.amount === null), {
    message: 'Укажите либо процент, либо сумму',
  });

/** Админ-панель (TASKS 17.1–17.5). Все маршруты — только для роли admin. */
export function adminRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.use(requireAuth(prisma, env.JWT_ACCESS_SECRET), requireRole('admin'));

  const audit = (
    adminId: string,
    action: string,
    target: string,
    payload?: Prisma.InputJsonValue,
  ) => prisma.auditLog.create({ data: { adminId, action, target, payload } });

  // --- 17.1 Дашборд ---
  r.get('/stats', async (req, res) => {
    const days = z.coerce.number().int().min(7).max(180).default(30).parse(req.query.days);
    const now = new Date();
    const from = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - (days - 1) * DAY,
    );
    const [users, items, bookings, deals, totals] = await Promise.all([
      prisma.user.findMany({ where: { createdAt: { gte: from } }, select: { createdAt: true } }),
      prisma.item.findMany({ where: { createdAt: { gte: from } }, select: { createdAt: true } }),
      prisma.booking.findMany({ where: { createdAt: { gte: from } }, select: { createdAt: true } }),
      prisma.booking.findMany({
        where: { createdAt: { gte: from }, status: { in: [...DEAL] } },
        select: { createdAt: true, total: true, commission: true },
      }),
      Promise.all([
        prisma.user.count({ where: { deletedAt: null } }),
        prisma.item.count({ where: { status: 'active' } }),
        prisma.booking.count({ where: { status: { in: [...DEAL] } } }),
        prisma.booking.aggregate({
          where: { status: { in: [...DEAL] } },
          _sum: { total: true, commission: true },
        }),
        prisma.report.count({ where: { status: 'open' } }),
        prisma.dispute.count({ where: { status: 'open' } }),
      ]),
    ]);

    const series = Array.from({ length: days }, (_, k) => ({
      day: dayKey(new Date(from.getTime() + k * DAY)),
      users: 0,
      items: 0,
      bookings: 0,
      turnover: 0,
      commission: 0,
    }));
    const at = new Map(series.map((s) => [s.day, s]));
    for (const u of users) at.get(dayKey(u.createdAt))!.users += 1;
    for (const i of items) at.get(dayKey(i.createdAt))!.items += 1;
    for (const b of bookings) at.get(dayKey(b.createdAt))!.bookings += 1;
    for (const d of deals) {
      const s = at.get(dayKey(d.createdAt))!;
      s.turnover += Number(d.total);
      s.commission += Number(d.commission);
    }
    const [usersTotal, activeItems, dealsTotal, sums, openReports, openDisputes] = totals;
    res.json({
      data: {
        totals: {
          users: usersTotal,
          activeItems,
          deals: dealsTotal,
          turnover: Number(sums._sum.total ?? 0),
          commission: Number(sums._sum.commission ?? 0),
          openReports,
          openDisputes,
        },
        series,
      },
    });
  });

  // --- 17.2 Модерация объявлений ---
  r.get('/items', async (req, res) => {
    const status = z
      .enum(['all', 'active', 'blocked', 'reported'])
      .default('reported')
      .parse(req.query.status);
    const reports = await prisma.report.groupBy({
      by: ['targetId'],
      where: { targetType: 'item', status: 'open' },
      _count: { _all: true },
    });
    const reported = new Map(reports.map((g) => [g.targetId, g._count._all]));
    const rows = await prisma.item.findMany({
      where:
        status === 'reported'
          ? { id: { in: [...reported.keys()] } }
          : status === 'all'
            ? {}
            : { status },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        title: true,
        status: true,
        createdAt: true,
        owner: { select: { id: true, name: true, isBlocked: true } },
      },
    });
    res.json({
      data: rows.map((i) => ({
        ...i,
        createdAt: i.createdAt.toISOString(),
        reports: reported.get(i.id) ?? 0,
      })),
    });
  });

  r.post('/items/:id/:action', async (req, res) => {
    const action = z.enum(['block', 'unblock']).parse(req.params.action);
    const itemId = id(req.params.id);
    const block = action === 'block';
    const reason = z.string().trim().max(500).optional().parse(req.body?.reason);
    const item = await prisma.item.findUnique({ where: { id: itemId }, select: { status: true } });
    if (!item) throw notFound('Объявление не найдено');
    if (block === (item.status === 'blocked')) throw conflict('NO_CHANGE', 'Статус уже такой');
    await prisma.$transaction([
      prisma.item.update({
        where: { id: itemId },
        data: { status: block ? 'blocked' : 'paused' },
      }),
      // Жалобы на заблокированную вещь закрываются вместе с ней.
      ...(block
        ? [
            prisma.report.updateMany({
              where: { targetType: 'item', targetId: itemId, status: 'open' },
              data: { status: 'resolved' },
            }),
          ]
        : []),
    ]);
    await audit(currentUser(req).id, `item.${action}`, itemId, reason ? { reason } : undefined);
    res.status(204).end();
  });

  // --- 17.2 Пользователи ---
  r.get('/users', async (req, res) => {
    const q = z.string().trim().max(80).optional().parse(req.query.q);
    const rows = await prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(q && {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        }),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBlocked: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    });
    res.json({
      data: rows.map(({ _count, ...u }) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
        items: _count.items,
      })),
    });
  });

  r.post('/users/:id/:action', async (req, res) => {
    const action = z.enum(['block', 'unblock']).parse(req.params.action);
    const userId = id(req.params.id);
    const block = action === 'block';
    const me = currentUser(req).id;
    if (userId === me) throw conflict('SELF', 'Нельзя заблокировать себя');
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!u) throw notFound('Пользователь не найден');
    if (u.role === 'admin') throw conflict('ADMIN', 'Администратора заблокировать нельзя');
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { isBlocked: block } }),
      // Объявления заблокированного пользователя снимаются с публикации.
      ...(block
        ? [
            prisma.item.updateMany({
              where: { ownerId: userId, status: 'active' },
              data: { status: 'paused' },
            }),
          ]
        : []),
    ]);
    await audit(me, `user.${action}`, userId);
    res.status(204).end();
  });

  // --- 17.3 Жалобы ---
  r.get('/reports', async (req, res) => {
    const status = z.enum(['open', 'resolved', 'rejected']).default('open').parse(req.query.status);
    const rows = await prisma.report.findMany({
      where: { status },
      orderBy: { createdAt: 'asc' },
      take: 100,
      include: { reporter: { select: { id: true, name: true } } },
    });
    res.json({ data: rows.map((x) => ({ ...x, createdAt: x.createdAt.toISOString() })) });
  });

  r.post('/reports/:id', async (req, res) => {
    const reportId = id(req.params.id);
    const { status } = parse(z.object({ status: z.enum(['resolved', 'rejected']) }), req.body);
    const done = await prisma.report.updateMany({
      where: { id: reportId, status: 'open' },
      data: { status },
    });
    if (done.count === 0) throw notFound('Открытая жалоба не найдена');
    await audit(currentUser(req).id, `report.${status}`, reportId);
    res.status(204).end();
  });

  // --- 17.4 Категории ---
  r.get('/categories', async (_req, res) => {
    const rows = await prisma.category.findMany({
      orderBy: { position: 'asc' },
      include: { _count: { select: { items: true } } },
    });
    res.json({ data: rows.map(({ _count, ...c }) => ({ ...c, items: _count.items })) });
  });

  r.post('/categories', async (req, res) => {
    const input = parse(categorySchema, req.body);
    if (await prisma.category.findUnique({ where: { slug: input.slug } })) {
      throw conflict('SLUG_TAKEN', 'Такой slug уже есть');
    }
    const c = await prisma.category.create({ data: input });
    await audit(currentUser(req).id, 'category.create', c.id, input);
    res.status(201).json({ data: c });
  });

  r.patch('/categories/:id', async (req, res) => {
    const catId = id(req.params.id);
    const input = parse(categorySchema.partial(), req.body);
    const c = await prisma.category.update({ where: { id: catId }, data: input }).catch(() => {
      throw notFound('Категория не найдена');
    });
    await audit(currentUser(req).id, 'category.update', catId, input);
    res.json({ data: c });
  });

  // Удалить можно только пустую категорию: у вещей категория обязательна.
  r.delete('/categories/:id', async (req, res) => {
    const catId = id(req.params.id);
    const c = await prisma.category.findUnique({
      where: { id: catId },
      include: { _count: { select: { items: true, children: true } } },
    });
    if (!c) throw notFound('Категория не найдена');
    if (c._count.items > 0 || c._count.children > 0) {
      throw conflict('NOT_EMPTY', 'В категории есть вещи или подкатегории');
    }
    await prisma.category.delete({ where: { id: catId } });
    await audit(currentUser(req).id, 'category.delete', catId, { slug: c.slug });
    res.status(204).end();
  });

  // --- 17.4 Промокоды ---
  const promoView = (p: Awaited<ReturnType<typeof prisma.promoCode.findFirstOrThrow>>) => ({
    ...p,
    amount: p.amount === null ? null : Number(p.amount),
    validFrom: p.validFrom.toISOString(),
    validTo: p.validTo?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    active: (!p.validTo || p.validTo > new Date()) && (p.maxUses === null || p.used < p.maxUses),
  });

  r.get('/promos', async (_req, res) => {
    const rows = await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ data: rows.map(promoView) });
  });

  r.post('/promos', async (req, res) => {
    const input = parse(promoSchema, req.body);
    if (await prisma.promoCode.findUnique({ where: { code: input.code } })) {
      throw conflict('CODE_TAKEN', 'Такой промокод уже есть');
    }
    const p = await prisma.promoCode.create({
      data: { ...input, amount: input.amount === null ? null : BigInt(input.amount) },
    });
    await audit(currentUser(req).id, 'promo.create', p.id, { code: p.code });
    res.status(201).json({ data: promoView(p) });
  });

  // Выключение промокода: срок действия заканчивается сейчас.
  r.post('/promos/:id/disable', async (req, res) => {
    const promoId = id(req.params.id);
    const p = await prisma.promoCode
      .update({ where: { id: promoId }, data: { validTo: new Date() } })
      .catch(() => {
        throw notFound('Промокод не найден');
      });
    await audit(currentUser(req).id, 'promo.disable', promoId, { code: p.code });
    res.json({ data: promoView(p) });
  });

  // --- 17.5 Журнал действий ---
  r.get('/audit', async (_req, res) => {
    const rows = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { admin: { select: { id: true, name: true } } },
    });
    res.json({ data: rows.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })) });
  });

  return r;
}
