import { DEFAULT_DEPOSIT_PERCENT } from '@sharethings/shared';
import type { Prisma } from '../../generated/prisma/client';

/** Шаг округления координат для публичной карточки: ≈ 500 м (AC-07). */
const APPROX_STEP = 0.005;
const approx = (v: number) => Math.round(v / APPROX_STEP) * APPROX_STEP;

const money = (v: bigint | null) => (v === null ? null : Number(v));

/** Залог, который увидит арендатор: заданный или 30 % оценки (D-17). */
export function effectiveDeposit(item: { deposit: bigint | null; estimatedValue: bigint }) {
  return item.deposit !== null
    ? Number(item.deposit)
    : Math.round((Number(item.estimatedValue) * DEFAULT_DEPOSIT_PERCENT) / 100);
}

export const itemDetailInclude = {
  category: { select: { id: true, slug: true, nameRu: true, icon: true } },
  photos: { orderBy: { position: 'asc' } },
  owner: {
    select: {
      id: true,
      name: true,
      avatarUrl: true,
      ratingAvg: true,
      ratingCount: true,
      dealsCount: true,
      trustScore: true,
      responseMinutesMedian: true,
      verifications: { select: { type: true } },
    },
  },
  blocks: { orderBy: { startAt: 'asc' } },
} satisfies Prisma.ItemInclude;

type ItemDetailRow = Prisma.ItemGetPayload<{ include: typeof itemDetailInclude }>;

/** Карточка вещи. Точный адрес и сырые поля — только владельцу. */
export function toItemDetail(i: ItemDetailRow, viewerId?: string) {
  const isOwner = viewerId === i.ownerId;
  return {
    id: i.id,
    title: i.title,
    description: i.description,
    condition: i.condition,
    status: i.status,
    pricePerHour: money(i.pricePerHour),
    pricePerDay: Number(i.pricePerDay),
    weekDiscountPct: i.weekDiscountPct,
    monthDiscountPct: i.monthDiscountPct,
    deposit: effectiveDeposit(i),
    minDays: i.minDays,
    maxDays: i.maxDays,
    instantBook: i.instantBook,
    rules: i.rules,
    areaLabel: i.areaLabel,
    approx: { lat: approx(i.lat), lng: approx(i.lng) },
    ratingAvg: i.ratingAvg,
    ratingCount: i.ratingCount,
    viewsCount: i.viewsCount,
    createdAt: i.createdAt.toISOString(),
    category: i.category,
    photos: i.photos.map((p) => ({ id: p.id, url: p.url, width: p.width, height: p.height })),
    model3dUrl: i.model3dUrl,
    owner: {
      id: i.owner.id,
      name: i.owner.name,
      avatarUrl: i.owner.avatarUrl,
      ratingAvg: i.owner.ratingAvg,
      ratingCount: i.owner.ratingCount,
      dealsCount: i.owner.dealsCount,
      trustScore: i.owner.trustScore,
      responseMinutesMedian: i.owner.responseMinutesMedian,
      verified: i.owner.verifications.map((v) => v.type),
    },
    isOwner,
    // Данные для формы редактирования.
    edit: isOwner
      ? {
          categoryId: i.categoryId,
          deposit: money(i.deposit),
          estimatedValue: Number(i.estimatedValue),
          lat: i.lat,
          lng: i.lng,
          address: i.address,
          photos: i.photos.map((p) => ({
            url: p.url,
            publicId: p.publicId ?? undefined,
            width: p.width ?? undefined,
            height: p.height ?? undefined,
          })),
          blocks: i.blocks.map((b) => ({
            start: b.startAt.toISOString(),
            end: b.endAt.toISOString(),
            note: b.note ?? undefined,
          })),
        }
      : null,
  };
}

export const itemCardInclude = {
  category: { select: { icon: true } },
  photos: { orderBy: { position: 'asc' }, take: 1 },
} satisfies Prisma.ItemInclude;

type ItemCardRow = Prisma.ItemGetPayload<{ include: typeof itemCardInclude }>;

/** Данные для ItemCard на сайте. */
export function toItemCard(i: ItemCardRow) {
  return {
    id: i.id,
    title: i.title,
    area: i.areaLabel,
    pricePerDay: Number(i.pricePerDay),
    deposit: effectiveDeposit(i),
    rating: i.ratingAvg,
    reviews: i.ratingCount,
    photoUrl: i.photos[0]?.url,
    categoryIcon: i.category.icon,
    instantBook: i.instantBook,
    status: i.status,
  };
}
