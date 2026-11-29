import { BLOCKING_STATUSES, type ItemSearchQuery } from '@sharethings/shared';
import { Prisma } from '../../generated/prisma/client';

/** Порог похожести слова для опечаток (D-32). */
export const TYPO_THRESHOLD = 0.4;
/** Короче — нечёткий поиск даёт мусор («перф» → «перчатки», «руль»). */
export const TYPO_MIN_LENGTH = 5;
const DAY_MS = 86_400_000;

/** Экранирует %, _ и \ для ILIKE — пользовательский текст не становится шаблоном. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Точка пользователя для расстояния: ll_to_earth(lat, lng) или null. */
function origin(q: ItemSearchQuery) {
  return q.lat !== undefined && q.lng !== undefined
    ? Prisma.sql`ll_to_earth(${q.lat}::float8, ${q.lng}::float8)`
    : null;
}

/** Расстояние в метрах до вещи или NULL, если точка не задана. */
export function distanceSql(q: ItemSearchQuery) {
  const o = origin(q);
  return o ? Prisma.sql`earth_distance(${o}, ll_to_earth(i.lat, i.lng))` : Prisma.sql`NULL::float8`;
}

/**
 * Условия поиска (SPEC § 5, TASKS 6.1). Таблицы: i — "Item", c — "Category".
 * Все значения передаются параметрами, а не вклеиваются в SQL.
 */
export function whereSql(q: ItemSearchQuery) {
  const conds: Prisma.Sql[] = [Prisma.sql`i.status = 'active'`];

  if (q.q) {
    const like = likePattern(q.q);
    const typo =
      q.q.length >= TYPO_MIN_LENGTH
        ? Prisma.sql`OR word_similarity(${q.q}, i.title) >= ${TYPO_THRESHOLD}`
        : Prisma.empty;
    conds.push(Prisma.sql`(i.title ILIKE ${like} OR i.description ILIKE ${like} ${typo})`);
  }
  if (q.category) conds.push(Prisma.sql`c.slug = ${q.category}`);
  if (q.priceMin !== undefined) conds.push(Prisma.sql`i."pricePerDay" >= ${q.priceMin}`);
  if (q.priceMax !== undefined) conds.push(Prisma.sql`i."pricePerDay" <= ${q.priceMax}`);
  if (q.rating !== undefined && q.rating > 0) {
    conds.push(Prisma.sql`i."ratingAvg" >= ${q.rating}`);
  }
  if (q.instant) conds.push(Prisma.sql`i."instantBook" = true`);

  // Свободна на даты: нет занимающих броней и блокировок владельца (SPEC § 4.3).
  if (q.from) {
    const from = q.from;
    const to = q.to && q.to > from ? q.to : new Date(from.getTime() + DAY_MS);
    const statuses = Prisma.join(BLOCKING_STATUSES.map((s) => Prisma.sql`${s}::"BookingStatus"`));
    conds.push(Prisma.sql`NOT EXISTS (
      SELECT 1 FROM "Booking" b
      WHERE b."itemId" = i.id AND b.status IN (${statuses})
        AND b."startAt" < ${to} AND b."endAt" > ${from}
    )`);
    conds.push(Prisma.sql`NOT EXISTS (
      SELECT 1 FROM "ItemBlock" ib
      WHERE ib."itemId" = i.id AND ib."startAt" < ${to} AND ib."endAt" > ${from}
    )`);
  }

  // Видимая область карты важнее радиуса: на карте пользователь сам выбирает зону.
  if (q.bbox) {
    const b = q.bbox;
    conds.push(Prisma.sql`i.lat BETWEEN ${b.minLat} AND ${b.maxLat}`);
    conds.push(Prisma.sql`i.lng BETWEEN ${b.minLng} AND ${b.maxLng}`);
  } else {
    const o = origin(q);
    if (o) {
      const meters = q.radiusKm * 1000;
      // earth_box отбирает кандидатов по GiST-индексу, earth_distance уточняет (D-26).
      conds.push(Prisma.sql`earth_box(${o}, ${meters}::float8) @> ll_to_earth(i.lat, i.lng)`);
      conds.push(Prisma.sql`earth_distance(${o}, ll_to_earth(i.lat, i.lng)) <= ${meters}::float8`);
    }
  }

  return Prisma.join(conds, ' AND ');
}

/** Порядок выдачи; i.id в конце — стабильный порядок для пагинации. */
export function orderSql(q: ItemSearchQuery) {
  const hasPoint = origin(q) !== null;
  switch (q.sort) {
    case 'price_asc':
      return Prisma.sql`i."pricePerDay" ASC, i.id`;
    case 'price_desc':
      return Prisma.sql`i."pricePerDay" DESC, i.id`;
    case 'rating':
      return Prisma.sql`i."ratingAvg" DESC, i."ratingCount" DESC, i.id`;
    case 'distance':
      return hasPoint
        ? Prisma.sql`${distanceSql(q)} ASC, i.id`
        : Prisma.sql`i."createdAt" DESC, i.id`;
    case 'new':
      return Prisma.sql`i."createdAt" DESC, i.id`;
    case 'relevance':
    default: {
      // Поднятые Premium-объявления выше, затем совпадение текста, рейтинг и свежесть.
      const boost = Prisma.sql`(i."boostedUntil" > now()) DESC NULLS LAST`;
      const text = q.q
        ? Prisma.sql`, (i.title ILIKE ${likePattern(q.q)}) DESC, word_similarity(${q.q}, i.title) DESC`
        : Prisma.empty;
      return Prisma.sql`${boost}${text}, i."ratingAvg" DESC, i."createdAt" DESC, i.id`;
    }
  }
}

/** Курсор — смещение в base64url: стабильно для любого порядка сортировки. */
export const encodeCursor = (offset: number) => Buffer.from(String(offset)).toString('base64url');

export function decodeCursor(cursor: string | undefined): number {
  if (!cursor) return 0;
  const n = Number(Buffer.from(cursor, 'base64url').toString());
  return Number.isInteger(n) && n >= 0 && n <= 10_000 ? n : 0;
}
