import { createReviewSchema } from '@sharethings/shared';
import { Router } from 'express';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { parse } from '../../lib/errors';
import { createReview } from './service';

/** POST /bookings/:id/review (TASKS 11.5). Монтируется раньше bookingsRouter. */
export function reviewsRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.post('/:id/review', requireAuth(prisma, env.JWT_ACCESS_SECRET), async (req, res) => {
    const input = parse(createReviewSchema, req.body);
    await createReview(prisma, String(req.params.id), currentUser(req).id, input);
    res.status(201).json({ data: { ok: true } });
  });
  return r;
}

/** Свежие публичные отзывы с оценкой 4–5 для главной (TASKS 18.1). */
export function recentReviewsRouter({ prisma }: { prisma: PrismaClient }) {
  const r = Router();
  /** Число закрытых сделок для главной — вместо выдуманной цифры экономии. */
  r.get('/stats/deals', async (_req, res) => {
    const deals = await prisma.booking.count({
      where: { status: { in: ['returned', 'completed'] } },
    });
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ data: { deals } });
  });
  r.get('/reviews/recent', async (_req, res) => {
    const rows = await prisma.review.findMany({
      where: {
        role: 'renter',
        publishedAt: { not: null },
        rating: { gte: 4 },
        text: { not: null },
      },
      orderBy: { publishedAt: 'desc' },
      take: 6,
      select: {
        id: true,
        rating: true,
        text: true,
        author: { select: { name: true, avatarUrl: true } },
        item: { select: { id: true, title: true } },
      },
    });
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ data: rows });
  });
  return r;
}
