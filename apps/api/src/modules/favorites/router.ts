import { Router } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { notFound } from '../../lib/errors';
import { itemCardInclude, toItemCard } from '../items/mappers';

/** Избранное (TASKS 6.6). PUT/DELETE идемпотентны: повторное нажатие не ошибка. */
export function favoritesRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.use(requireAuth(prisma, env.JWT_ACCESS_SECRET));
  const itemId = (v: unknown) => z.string().min(1).max(64).parse(v);

  /** Только id — чтобы отметить сердечки в каталоге одним запросом. */
  r.get('/ids', async (req, res) => {
    const rows = await prisma.favorite.findMany({
      where: { userId: currentUser(req).id },
      select: { itemId: true },
    });
    res.json({ data: rows.map((r) => r.itemId) });
  });

  r.get('/', async (req, res) => {
    const rows = await prisma.favorite.findMany({
      where: { userId: currentUser(req).id },
      orderBy: { createdAt: 'desc' },
      include: { item: { include: itemCardInclude } },
    });
    res.json({ data: rows.map((f) => toItemCard(f.item)) });
  });

  r.put('/:itemId', async (req, res) => {
    const id = itemId(req.params.itemId);
    const item = await prisma.item.findUnique({ where: { id }, select: { status: true } });
    if (!item || item.status !== 'active') throw notFound('Объявление не найдено');
    const userId = currentUser(req).id;
    await prisma.favorite.upsert({
      where: { userId_itemId: { userId, itemId: id } },
      create: { userId, itemId: id },
      update: {},
    });
    res.status(204).end();
  });

  r.delete('/:itemId', async (req, res) => {
    await prisma.favorite.deleteMany({
      where: { userId: currentUser(req).id, itemId: itemId(req.params.itemId) },
    });
    res.status(204).end();
  });

  return r;
}
