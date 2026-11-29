import { z } from 'zod';

export const emailSchema = z.email('Неверный email').max(254).toLowerCase();

export const passwordSchema = z
  .string()
  .min(8, 'Минимум 8 символов')
  .max(128, 'Максимум 128 символов')
  .regex(/[A-Za-zА-Яа-яЁё]/, 'Нужна хотя бы одна буква')
  .regex(/\d/, 'Нужна хотя бы одна цифра');

export const nameSchema = z.string().trim().min(2, 'Минимум 2 символа').max(60);

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Введите пароль').max(128),
});

export const googleAuthSchema = z.object({ credential: z.string().min(20) });

/** Mini App присылает initData строкой; сайт — поля Login Widget. */
export const telegramAuthSchema = z.union([
  z.object({ initData: z.string().min(10) }),
  z.object({
    id: z.coerce.number().int().positive(),
    first_name: z.string(),
    last_name: z.string().optional(),
    username: z.string().optional(),
    photo_url: z.url().optional(),
    auth_date: z.coerce.number().int(),
    hash: z.string().length(64),
  }),
]);

export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  city: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(500).optional(),
  phone: z
    .string()
    .regex(/^\+?\d{9,15}$/, 'Телефон в формате +998901234567')
    .optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
