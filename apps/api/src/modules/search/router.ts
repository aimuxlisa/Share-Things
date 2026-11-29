import { itemSearchSchema } from '@sharethings/shared';
import { Router } from 'express';
import { z } from 'zod';
import { Prisma, type PrismaClient } from '../../generated/prisma/client';
import { parse } from '../../lib/errors';
import { itemCardInclude, toItemCard } from '../items/mappers';
import {
  decodeCursor,
  distanceSql,
  encodeCursor,
  likePattern,
  orderSql,
  TYPO_MIN_LENGTH,
  TYPO_THRESHOLD,
  whereSql,
} from './query';

const FROM = Prisma.sql`"Item" i JOIN "Category" c ON c.id = i."categoryId"`;
/** Точки на карте — с тем же округлением, что и в карточке (D-35). */
const APPROX = 0.005;
const approx = (v: number) => Math.round(v / APPROX) * APPROX;
const MAP_LIMIT = 400;

export function searchRouter({ prisma }: { prisma: PrismaClient }) {
  const r = Router();

  /** Каталог (TASKS 6.1): фильтры, сортировка, курсор, общее количество. */
  r.get('/items', async (req, res) => {
    const q = parse(itemSearchSchema, req.query);
    const offset = decodeCursor(q.cursor);
    const where = whereSql(q);

    const [rows, [{ total }]] = await Promise.all([
      prisma.$queryRaw<{ id: string; dist: number | null }[]>(Prisma.sql`
        SELECT i.id, ${distanceSql(q)} AS dist
        FROM ${FROM}
        WHERE ${where}
        ORDER BY ${orderSql(q)}
        LIMIT ${q.limit + 1} OFFSET ${offset}`),
      prisma.$queryRaw<[{ total: number }]>(Prisma.sql`
        SELECT count(*)::int AS total FROM ${FROM} WHERE ${where}`),
    ]);

    const page = rows.slice(0, q.limit);
    const items = await prisma.item.findMany({
      where: { id: { in: page.map((r) => r.id) } },
      include: itemCardInclude,
    });
    const byId = new Map(items.map((i) => [i.id, i]));

    res.json({
      data: {
        total,
        nextCursor: rows.length > q.limit ? encodeCursor(offset + q.limit) : null,
        items: page.map(({ id, dist }) => ({
          ...toItemCard(byId.get(id)!),
          distanceKm: dist === null ? undefined : Math.round(dist / 100) / 10,
        })),
      },
    });
  });

  /** Точки для карты каталога (TASKS 6.4): те же фильтры, до 400 вещей. */
  r.get('/items/map', async (req, res) => {
    const q = parse(itemSearchSchema, req.query);
    const rows = await prisma.$queryRaw<
      { id: string; title: string; lat: number; lng: number; price: bigint; instant: boolean }[]
    >(Prisma.sql`
      SELECT i.id, i.title, i.lat, i.lng, i."pricePerDay" AS price, i."instantBook" AS instant
      FROM ${FROM}
      WHERE ${whereSql(q)}
      ORDER BY ${orderSql(q)}
      LIMIT ${MAP_LIMIT}`);
    res.json({
      data: {
        truncated: rows.length === MAP_LIMIT,
        points: rows.map((p) => ({
          id: p.id,
          title: p.title,
          lat: approx(p.lat),
          lng: approx(p.lng),
          pricePerDay: Number(p.price),
          instantBook: p.instant,
        })),
      },
    });
  });

  /** Подсказки в поиске (TASKS 6.5). Опечатки — с TYPO_MIN_LENGTH символов. */
  r.get('/items/suggest', async (req, res) => {
    const q = z.string().trim().min(2).max(60).parse(req.query.q);
    const like = likePattern(q);
    const [titles, categories] = await Promise.all([
      prisma.$queryRaw<{ title: string }[]>(Prisma.sql`
        SELECT title FROM (
          SELECT DISTINCT ON (lower(i.title)) i.title,
                 (i.title ILIKE ${like}) AS exact, word_similarity(${q}, i.title) AS sim
          FROM "Item" i
          WHERE i.status = 'active'
            AND (i.title ILIKE ${like}
                 OR (${q.length >= TYPO_MIN_LENGTH} AND word_similarity(${q}, i.title) >= ${TYPO_THRESHOLD}))
          ORDER BY lower(i.title)
        ) t
        ORDER BY exact DESC, sim DESC
        LIMIT 6`),
      prisma.category.findMany({
        where: { nameRu: { contains: q, mode: 'insensitive' } },
        select: { slug: true, nameRu: true, icon: true },
        take: 3,
      }),
    ]);
    res.json({ data: { titles: titles.map((t) => t.title), categories } });
  });

  return r;
}
