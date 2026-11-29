import { Router } from 'express';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { notFound } from '../../lib/errors';
import { assertUnderLimit } from '../items/router';
import { ownerCabinet, ownerCalendar, renterCabinet } from './service';
import { z } from 'zod';

/** Личные кабинеты (TASKS 15.1–15.3): данные только текущего пользователя. */
export function cabinetRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.use(requireAuth(prisma, env.JWT_ACCESS_SECRET));

  r.get('/renter', async (req, res) => {
    res.json({ data: await renterCabinet(prisma, currentUser(req).id) });
  });

  r.get('/owner', async (req, res) => {
    res.json({ data: await ownerCabinet(prisma, currentUser(req).id) });
  });

  r.get('/owner/calendar', async (req, res) => {
    const days = z.coerce.number().int().min(1).max(90).catch(30).parse(req.query.days);
    res.json({ data: await ownerCalendar(prisma, currentUser(req).id, days) });
  });

  /** Дублирование объявления (TASKS 15.5): копия в черновике с теми же фото и блокировками. */
  r.post('/items/:id/duplicate', async (req, res) => {
    const { id: userId } = currentUser(req);
    const id = z.string().min(1).max(64).parse(req.params.id);
    const src = await prisma.item.findFirst({
      where: { id, ownerId: userId },
      include: { photos: true, blocks: true },
    });
    if (!src) throw notFound('Объявление не найдено');
    await assertUnderLimit(prisma, userId);
    const { id: _id, createdAt: _c, updatedAt: _u, photos, blocks, ...rest } = src;
    const copy = await prisma.item.create({
      data: {
        ...rest,
        title: `${src.title} (копия)`.slice(0, 120),
        status: 'draft',
        viewsCount: 0,
        ratingAvg: 0,
        ratingCount: 0,
        boostedUntil: null,
        photos: { create: photos.map(({ id: _p, itemId: _i, ...p }) => p) },
        blocks: { create: blocks.map(({ id: _b, itemId: _i, ...b }) => b) },
      },
      select: { id: true },
    });
    res.status(201).json({ data: { id: copy.id } });
  });

  return r;
}
