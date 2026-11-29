import { z } from 'zod';

/** Максимум для любой суммы: 100 млн ₽ в копейках — с запасом в пределах safe integer. */
export const MAX_MONEY = 10_000_000_000;

export const idSchema = z.string().min(1).max(64);

/** Сумма в копейках (D-18). */
export const moneySchema = z.number().int().min(0).max(MAX_MONEY);

export const latSchema = z.number().min(-90).max(90);
export const lngSchema = z.number().min(-180).max(180);

export const dateRangeSchema = z
  .object({ start: z.coerce.date(), end: z.coerce.date() })
  .refine((r) => r.end > r.start, {
    message: 'Дата окончания должна быть позже даты начала',
    path: ['end'],
  });

/** Курсорная пагинация (SPEC § 5). */
export const pageQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
