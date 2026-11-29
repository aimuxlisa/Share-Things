import { z } from 'zod';

export const REPORT_REASONS = [
  'Мошенничество или предоплата в обход',
  'Запрещённая или опасная вещь',
  'Неправда в описании или фото',
  'Оскорбления',
  'Другое',
] as const;

/** POST /reports (TASKS 7.11, 11.6). */
export const reportSchema = z.object({
  targetType: z.enum(['user', 'item', 'message']),
  targetId: z.string().min(1).max(64),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).optional(),
});

export type ReportInput = z.infer<typeof reportSchema>;
