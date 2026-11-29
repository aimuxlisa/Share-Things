import { Router } from 'express';
import { z } from 'zod';
import { Prisma, type PrismaClient } from '../../generated/prisma/client';
import { notFound } from '../../lib/errors';
import { itemCardInclude, toItemCard } from './mappers';

const id = (v: unknown) => z.string().min(1).max(64).parse(v);
const VIEW_TTL_MS = 3_600_000;

/** Отзывы, похожие вещи и просмотры для карточки (TASKS 7.6, 7.8, 7.11). */
export function itemExtrasRouter({ prisma }: { prisma: PrismaClient }) {
  const r = Router();

  /** Отзывы арендаторов о вещи с разбивкой по звёздам и фильтром ?rating=5. */
  r.get('/items/:id/reviews', async (req, res) => {
    const itemId = id(req.params.id);
    const { rating, cursor } = z
      .object({
        rating: z.coerce.number().int().min(1).max(5).optional(),
        cursor: z.string().max(64).optional(),
      })
      .parse(req.query);
    const where = { itemId, publishedAt: { not: null }, role: 'renter' as const };

    const [rows, groups] = await Promise.all([
      prisma.review.findMany({
        where: { ...where, ...(rating && { rating }) },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: 11,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        include: { author: { select: { id: true, name: true, avatarUrl: true } } },
      }),
      prisma.review.groupBy({ by: ['rating'], where, _count: true }),
    ]);

    const page = rows.slice(0, 10);
    res.json({
      data: {
        distribution: Object.fromEntries(
          [1, 2, 3, 4, 5].map((s) => [s, groups.find((g) => g.rating === s)?._count ?? 0]),
        ),
        nextCursor: rows.length > 10 ? page[page.length - 1]!.id : null,
        reviews: page.map((rv) => ({
          id: rv.id,
          rating: rv.rating,
          text: rv.text,
          photos: rv.photos,
          author: rv.author,
          publishedAt: rv.publishedAt!.toISOString(),
        })),
      },
    });
  });

  /** Похожие: та же категория, ближе к этой вещи, сначала с хорошим рейтингом. */
  r.get('/items/:id/similar', async (req, res) => {
    const itemId = id(req.params.id);
    const item = await prisma.item.findUnique({
      where: { id: itemId },
      select: { categoryId: true, lat: true, lng: true },
    });
    if (!item) throw notFound('Объявление не найдено');
    const rows = await prisma.$queryRaw<{ id: string; dist: number }[]>(Prisma.sql`
      SELECT i.id, earth_distance(ll_to_earth(${item.lat}::float8, ${item.lng}::float8), ll_to_earth(i.lat, i.lng)) AS dist
      FROM "Item" i
      WHERE i.status = 'active' AND i."categoryId" = ${item.categoryId} AND i.id <> ${itemId}
      ORDER BY dist ASC, i."ratingAvg" DESC
      LIMIT 8`);
    const cards = await prisma.item.findMany({
      where: { id: { in: rows.map((r) => r.id) } },
      include: itemCardInclude,
    });
    const byId = new Map(cards.map((c) => [c.id, c]));
    res.json({
      data: rows.map((r) => ({
        ...toItemCard(byId.get(r.id)!),
        distanceKm: Math.round(r.dist / 100) / 10,
      })),
    });
  });

  // Один просмотр в час с одного IP: обновление страницы не накручивает счётчик.
  const seen = new Map<string, number>();
  r.post('/items/:id/view', async (req, res) => {
    const itemId = id(req.params.id);
    const key = `${req.ip}:${itemId}`;
    const now = Date.now();
    if ((seen.get(key) ?? 0) < now - VIEW_TTL_MS) {
      seen.set(key, now);
      if (seen.size > 50_000) seen.clear(); // защита памяти без отдельного кэша
      await prisma.item.updateMany({
        where: { id: itemId, status: 'active' },
        data: { viewsCount: { increment: 1 } },
      });
    }
    res.status(204).end();
  });

  return r;
}
