import { z } from 'zod';
import { idSchema, latSchema, lngSchema, moneySchema, pageQuerySchema } from './common';

export const ITEM_CONDITIONS = ['new', 'like_new', 'good', 'fair'] as const;
export const ITEM_CONDITION_LABEL: Record<(typeof ITEM_CONDITIONS)[number], string> = {
  new: 'Новая',
  like_new: 'Как новая',
  good: 'Хорошее',
  fair: 'Есть следы использования',
};

const pct = z.number().int().min(0).max(90);

const itemFields = z.object({
  categoryId: idSchema,
  title: z.string().trim().min(3, 'Минимум 3 символа').max(120),
  description: z.string().trim().min(20, 'Опишите вещь подробнее: минимум 20 символов').max(4000),
  condition: z.enum(ITEM_CONDITIONS),
  pricePerHour: moneySchema.positive().nullable().optional(),
  pricePerDay: moneySchema.positive('Укажите цену за сутки'),
  weekDiscountPct: pct.default(0),
  monthDiscountPct: pct.default(0),
  deposit: moneySchema.nullable().optional(),
  estimatedValue: moneySchema,
  minDays: z.number().int().min(1).max(90).default(1),
  maxDays: z.number().int().min(1).max(365).default(30),
  instantBook: z.boolean().default(false),
  rules: z.string().trim().max(2000).optional(),
  lat: latSchema,
  lng: lngSchema,
  address: z.string().trim().max(200).optional(),
  areaLabel: z.string().trim().min(2).max(80),
});

export const MAX_PHOTOS = 10;

/** Фото уже загружено в Cloudinary; порядок в массиве = порядок в галерее, первое — обложка. */
export const itemPhotoSchema = z.object({
  url: z.url(),
  publicId: z.string().max(255).optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
});

/** Даты, закрытые владельцем. Полуинтервал [start, end). */
export const itemBlockSchema = z
  .object({
    start: z.coerce.date(),
    end: z.coerce.date(),
    note: z.string().trim().max(100).optional(),
  })
  .refine((b) => b.end > b.start, { message: 'Конец раньше начала', path: ['end'] });

const relations = z.object({
  photos: z.array(itemPhotoSchema).max(MAX_PHOTOS, `Не больше ${MAX_PHOTOS} фото`),
  blocks: z.array(itemBlockSchema).max(60, 'Слишком много закрытых периодов'),
});

const daysOrder = (v: { minDays?: number; maxDays?: number }) =>
  v.minDays === undefined || v.maxDays === undefined || v.maxDays >= v.minDays;
const daysIssue = { message: 'Максимальный срок меньше минимального', path: ['maxDays'] };

/** Создание: черновик или сразу публикация (D-34 — фото необязательны). */
export const createItemSchema = itemFields
  .extend({
    photos: relations.shape.photos.default([]),
    blocks: relations.shape.blocks.default([]),
    status: z.enum(['draft', 'active']).default('active'),
  })
  .refine(daysOrder, daysIssue);

/** Правка: любые поля; photos и blocks, если пришли, заменяют список целиком. */
export const updateItemSchema = itemFields
  .partial()
  .extend({
    photos: relations.shape.photos.optional(),
    blocks: relations.shape.blocks.optional(),
    status: z.enum(['draft', 'active', 'paused']).optional(),
  })
  .refine(daysOrder, daysIssue);

/** Лимит объявлений по тарифу (PRD § 6.8). */
export const ITEM_LIMIT = { free: 5, premium: 50 } as const;

export const ITEM_SORTS = [
  'relevance',
  'price_asc',
  'price_desc',
  'rating',
  'distance',
  'new',
] as const;

export const ITEM_SORT_LABEL: Record<(typeof ITEM_SORTS)[number], string> = {
  relevance: 'Сначала подходящие',
  price_asc: 'Сначала дешевле',
  price_desc: 'Сначала дороже',
  rating: 'По рейтингу',
  distance: 'Ближе ко мне',
  new: 'Новые',
};

/** «minLng,minLat,maxLng,maxLat» — видимая область карты. */
const bboxSchema = z
  .string()
  .transform((v) => v.split(',').map(Number))
  .refine(
    (a) =>
      a.length === 4 &&
      a.every(Number.isFinite) &&
      a[0]! < a[2]! &&
      a[1]! < a[3]! &&
      Math.abs(a[1]!) <= 90 &&
      Math.abs(a[3]!) <= 90,
    'bbox: minLng,minLat,maxLng,maxLat',
  )
  .transform(([minLng, minLat, maxLng, maxLat]) => ({ minLng, minLat, maxLng, maxLat }) as const);

/** GET /items — параметры приходят строками из URL. Цены — копейки (D-18). */
export const itemSearchSchema = pageQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
  category: z.string().max(64).optional(),
  priceMin: z.coerce.number().int().min(0).optional(),
  priceMax: z.coerce.number().int().min(0).optional(),
  bbox: bboxSchema.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(0.5).max(100).default(10),
  rating: z.coerce.number().min(0).max(5).optional(),
  // z.coerce.boolean() превратил бы строку "false" в true.
  instant: z
    .enum(['true', 'false', '1', '0'])
    .transform((v) => v === 'true' || v === '1')
    .optional(),
  sort: z.enum(ITEM_SORTS).default('relevance'),
});

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
export type ItemSearchQuery = z.infer<typeof itemSearchSchema>;
