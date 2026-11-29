import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { LOCAL_DATABASE_URL } from './lib/localDb';

const optional = z
  .string()
  .optional()
  .transform((v) => v || undefined);

// Секреты внешних сервисов необязательны: без них соответствующая функция отвечает 503.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_URL: z.url().default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .optional()
    .transform((v) => v || LOCAL_DATABASE_URL),
  JWT_ACCESS_SECRET: optional,
  GOOGLE_CLIENT_ID: optional,
  TELEGRAM_BOT_TOKEN: optional,
  TELEGRAM_BOT_USERNAME: optional,
  /** Общий секрет бота и API (внутренний /bot). */
  BOT_API_SECRET: optional,
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  CLOUDINARY_CLOUD_NAME: optional,
  CLOUDINARY_API_KEY: optional,
  CLOUDINARY_API_SECRET: optional,
  PAYMENT_PROVIDER: z.enum(['mock', 'yookassa', 'stripe']).default('mock'),
  /** Разрешить тестовую оплату mock на сервере с NODE_ENV=production (демо диплома, D-40). */
  ALLOW_MOCK_PAYMENTS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  YOOKASSA_SHOP_ID: optional,
  YOOKASSA_SECRET_KEY: optional,
  STRIPE_SECRET_KEY: optional,
});

export type Env = Omit<z.infer<typeof envSchema>, 'JWT_ACCESS_SECRET'> & {
  JWT_ACCESS_SECRET: string;
};

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Неверные переменные окружения:\n${z.prettifyError(parsed.error)}`);
  }
  const env = parsed.data;
  let secret = env.JWT_ACCESS_SECRET;
  if (!secret || secret.length < 32) {
    if (env.NODE_ENV === 'production') {
      throw new Error('JWT_ACCESS_SECRET обязателен в production (минимум 32 символа)');
    }
    // В разработке — временный секрет: после перезапуска API нужно войти заново.
    secret = randomBytes(48).toString('base64url');
    if (env.NODE_ENV === 'development') {
      console.warn('JWT_ACCESS_SECRET не задан — используется временный (см. .env.example).');
    }
  }
  return { ...env, JWT_ACCESS_SECRET: secret };
}
