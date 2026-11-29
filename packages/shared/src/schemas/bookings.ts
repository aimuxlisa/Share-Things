import { z } from 'zod';
import { dateRangeSchema, idSchema } from './common';

export const promoCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{3,24}$/, 'Промокод: латиница, цифры и дефис');

/** POST /pricing/quote — предпросмотр цены на карточке. */
export const priceQuoteSchema = z.object({
  itemId: idSchema,
  range: dateRangeSchema,
  promoCode: promoCodeSchema.optional(),
});

/** POST /bookings. Цену считает сервер, клиент её не присылает. */
export const createBookingSchema = priceQuoteSchema.extend({
  message: z.string().trim().max(1000).optional(),
});

export const bookingListQuerySchema = z.object({
  role: z.enum(['renter', 'owner']),
  status: z.string().optional(),
  cursor: z.string().optional(),
});

export const disputeSchema = z.object({
  reason: z.string().trim().min(10, 'Опишите проблему: минимум 10 символов').max(2000),
});

export const protocolSchema = z.object({
  photos: z.array(z.url()).min(2, 'Нужно минимум 2 фото').max(12),
  checklist: z.record(z.string(), z.boolean()),
  note: z.string().trim().max(1000).optional(),
});

export type PriceQuoteInput = z.infer<typeof priceQuoteSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
