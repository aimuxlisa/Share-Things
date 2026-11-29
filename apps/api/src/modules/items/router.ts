import {
  BLOCKING_STATUSES,
  busyDays,
  createItemSchema,
  ITEM_LIMIT,
  updateItemSchema,
  type CreateItemInput,
  type UpdateItemInput,
} from '@sharethings/shared';
import { Router } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { currentUser, optionalAuth, requireAuth } from '../../lib/auth';
import { isOwnCloudinaryUrl, signUpload } from '../../lib/cloudinary';
import { planOf } from '../../lib/plan';
import { badRequest, conflict, forbidden, notFound, parse } from '../../lib/errors';
import type { Ai } from '../ai/client';
import { moderate } from '../ai/service';
import { itemCardInclude, itemDetailInclude, toItemCard, toItemDetail } from './mappers';

type Deps = { prisma: PrismaClient; env: Env };

/** Лимит считается по всем объявлениям, кроме заблокированных модерацией (5.7). */
export async function assertUnderLimit(prisma: PrismaClient, userId: string) {
  const plan = await planOf(prisma, userId);
  const count = await prisma.item.count({ where: { ownerId: userId, status: { not: 'blocked' } } });
  if (count >= ITEM_LIMIT[plan]) {
    throw conflict(
      'ITEM_LIMIT',
      plan === 'free'
        ? `На бесплатном тарифе до ${ITEM_LIMIT.free} объявлений. Premium — до ${ITEM_LIMIT.premium}.`
        : `Достигнут лимит ${ITEM_LIMIT.premium} объявлений`,
    );
  }
}

function assertOwnPhotos(env: Env, photos: { url: string }[] | undefined) {
  if (photos?.some((p) => !isOwnCloudinaryUrl(env, p.url))) {
    throw badRequest('Фото можно загрузить только через ShareThings');
  }
}

const big = (v: number | null | undefined) =>
  v === undefined ? undefined : v === null ? null : BigInt(v);

/** Поля вещи из формы → данные Prisma. */
function itemData(input: UpdateItemInput) {
  const {
    photos: _p,
    blocks: _b,
    pricePerHour,
    pricePerDay,
    deposit,
    estimatedValue,
    ...rest
  } = input;
  return {
    ...rest,
    pricePerHour: big(pricePerHour),
    pricePerDay: big(pricePerDay) ?? undefined,
    deposit: big(deposit),
    estimatedValue: big(estimatedValue) ?? undefined,
  };
}

const photoRows = (photos: NonNullable<CreateItemInput['photos']>) =>
  photos.map((p, position) => ({ ...p, position }));

const blockRows = (blocks: NonNullable<CreateItemInput['blocks']>) =>
  blocks.map((b) => ({ startAt: b.start, endAt: b.end, note: b.note }));

export function itemsRouter({ prisma, env, ai }: Deps & { ai?: Ai }) {
  /** TASKS 14.6: явные нарушения не публикуются. Сбой ИИ публикацию не блокирует. */
  const assertAllowed = async (...parts: (string | null | undefined)[]) => {
    const text = parts.filter(Boolean).join(' ');
    if (!text || !ai) return;
    const m = await moderate(ai, text);
    if (!m.allowed) throw badRequest(`Объявление не прошло модерацию: ${m.reasons.join('; ')}`);
  };

  const r = Router();
  const authed = requireAuth(prisma, env.JWT_ACCESS_SECRET);
  const maybeAuthed = optionalAuth(env.JWT_ACCESS_SECRET);

  r.get('/categories', async (_req, res) => {
    const categories = await prisma.category.findMany({
      orderBy: { position: 'asc' },
      select: {
        id: true,
        slug: true,
        nameRu: true,
        icon: true,
        _count: { select: { items: { where: { status: 'active' } } } },
      },
    });
    res.json({
      data: categories.map(({ _count, ...c }) => ({ ...c, itemsCount: _count.items })),
    });
  });

  // --- Свои объявления ---

  r.get('/items/mine', authed, async (req, res) => {
    const items = await prisma.item.findMany({
      where: { ownerId: currentUser(req).id },
      orderBy: { updatedAt: 'desc' },
      include: {
        ...itemCardInclude,
        _count: {
          select: { bookings: { where: { status: { in: ['pending', ...BLOCKING_STATUSES] } } } },
        },
      },
    });
    const plan = await planOf(prisma, currentUser(req).id);
    res.json({
      data: {
        limit: ITEM_LIMIT[plan],
        plan,
        items: items.map((i) => ({
          ...toItemCard(i),
          activeBookings: i._count.bookings,
          boostedUntil: i.boostedUntil?.toISOString() ?? null,
        })),
      },
    });
  });

  r.post('/items/photos/sign', authed, (req, res) => {
    res.json({ data: signUpload(env, `sharethings/items/${currentUser(req).id}`) });
  });

  r.post('/items', authed, async (req, res) => {
    const input = parse(createItemSchema, req.body);
    const { id: ownerId } = currentUser(req);
    assertOwnPhotos(env, input.photos);
    await assertUnderLimit(prisma, ownerId);
    await assertAllowed(input.title, input.description, input.rules);
    const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category) throw badRequest('Категория не найдена');

    const item = await prisma.item.create({
      data: {
        ...(itemData(input) as Omit<Prisma.ItemUncheckedCreateInput, 'ownerId'>),
        ownerId,
        photos: { create: photoRows(input.photos) },
        blocks: { create: blockRows(input.blocks) },
      },
      include: itemDetailInclude,
    });
    res.status(201).json({ data: toItemDetail(item, ownerId) });
  });

  // --- Публичная карточка ---

  r.get('/items/:id', maybeAuthed, async (req, res) => {
    const id = z.string().max(64).parse(req.params.id);
    const item = await prisma.item.findUnique({ where: { id }, include: itemDetailInclude });
    const viewer = req.user?.id;
    // Черновики, снятые и заблокированные видит только владелец.
    if (!item || (item.status !== 'active' && item.ownerId !== viewer)) {
      throw notFound('Объявление не найдено');
    }
    res.json({ data: toItemDetail(item, viewer) });
  });

  /** Занятые дни месяца для календаря: ?month=2026-12 (SPEC § 4.3). */
  r.get('/items/:id/availability', async (req, res) => {
    const id = z.string().max(64).parse(req.params.id);
    const [year, month] = z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'month в формате YYYY-MM')
      .parse(req.query.month)
      .split('-')
      .map(Number) as [number, number];
    const from = new Date(Date.UTC(year, month - 1, 1));
    const to = new Date(Date.UTC(year, month, 1));
    const overlap = { startAt: { lt: to }, endAt: { gt: from } };

    const [blocks, bookings] = await Promise.all([
      prisma.itemBlock.findMany({ where: { itemId: id, ...overlap } }),
      prisma.booking.findMany({
        where: { itemId: id, status: { in: [...BLOCKING_STATUSES] }, ...overlap },
        select: { startAt: true, endAt: true, status: true },
      }),
    ]);
    const busy = busyDays(
      { year, month },
      blocks.map((b) => ({ start: b.startAt, end: b.endAt })),
      bookings.map((b) => ({ start: b.startAt, end: b.endAt, status: b.status })),
    );
    res.json({
      data: { month: `${year}-${String(month).padStart(2, '0')}`, busy: [...busy].sort() },
    });
  });

  // --- Правка и удаление владельцем ---

  async function ownItem(id: string, userId: string) {
    const item = await prisma.item.findUnique({
      where: { id },
      select: { ownerId: true, status: true },
    });
    if (!item) throw notFound('Объявление не найдено');
    if (item.ownerId !== userId) throw forbidden('Это не ваше объявление');
    if (item.status === 'blocked') throw forbidden('Объявление заблокировано модерацией');
    return item;
  }

  r.patch('/items/:id', authed, async (req, res) => {
    const id = z.string().max(64).parse(req.params.id);
    const { id: userId } = currentUser(req);
    await ownItem(id, userId);
    const input = parse(updateItemSchema, req.body);
    assertOwnPhotos(env, input.photos);
    await assertAllowed(input.title, input.description, input.rules);
    if (
      input.categoryId &&
      !(await prisma.category.findUnique({ where: { id: input.categoryId } }))
    ) {
      throw badRequest('Категория не найдена');
    }

    const item = await prisma.$transaction(async (tx) => {
      if (input.photos) {
        await tx.itemPhoto.deleteMany({ where: { itemId: id } });
        await tx.itemPhoto.createMany({
          data: photoRows(input.photos).map((p) => ({ ...p, itemId: id })),
        });
      }
      if (input.blocks) {
        await tx.itemBlock.deleteMany({ where: { itemId: id } });
        await tx.itemBlock.createMany({
          data: blockRows(input.blocks).map((b) => ({ ...b, itemId: id })),
        });
      }
      return tx.item.update({
        where: { id },
        data: itemData(input) as Prisma.ItemUncheckedUpdateInput,
        include: itemDetailInclude,
      });
    });
    res.json({ data: toItemDetail(item, userId) });
  });

  r.delete('/items/:id', authed, async (req, res) => {
    const id = z.string().max(64).parse(req.params.id);
    await ownItem(id, currentUser(req).id);
    const bookings = await prisma.booking.count({ where: { itemId: id } });
    if (bookings > 0) {
      // История сделок и отзывы ссылаются на вещь — удалить нельзя, только снять.
      throw conflict(
        'HAS_BOOKINGS',
        'По этой вещи были брони, её нельзя удалить. Снимите объявление с публикации.',
      );
    }
    await prisma.item.delete({ where: { id } });
    res.status(204).end();
  });

  return r;
}
