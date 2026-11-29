import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { API_PREFIX, type HealthResponse } from '@sharethings/shared';
import type { Env } from './env';
import type { PrismaClient } from './generated/prisma/client';
import { errorHandler } from './lib/errors';
import { Ai, geminiTransport } from './modules/ai/client';
import { aiRouter } from './modules/ai/router';
import { cabinetRouter } from './modules/cabinet/router';
import { LoginLockout } from './modules/auth/lockout';
import { authRouter } from './modules/auth/router';
import { bookingsRouter, notificationsRouter } from './modules/bookings/router';
import { seoRouter } from './modules/seo/router';
import { recentReviewsRouter, reviewsRouter } from './modules/reviews/router';
import { chatRouter } from './modules/chat/router';
import { adminRouter } from './modules/admin/router';
import { adminDisputesRouter, handoverRouter } from './modules/handover/router';
import { createPayments, paymentsRouter } from './modules/payments/router';
import { premiumRouter } from './modules/premium/router';
import type { Payments } from './modules/payments/service';
import { favoritesRouter } from './modules/favorites/router';
import { geoRouter } from './modules/geo/router';
import { itemExtrasRouter } from './modules/items/extras';
import { itemsRouter } from './modules/items/router';
import { pricingRouter } from './modules/pricing/router';
import { reportsRouter } from './modules/reports/router';
import { searchRouter } from './modules/search/router';
import { uploadsRouter } from './modules/uploads/router';
import { usersRouter } from './modules/users/router';
import { botRouter, telegramLinkRouter } from './modules/telegram/router';

export interface AppDeps {
  webUrl: string;
  version: string;
  /** Возвращает true, если база отвечает. */
  checkDb: () => Promise<boolean>;
  /** Без prisma и env приложение поднимает только /health (для тестов каркаса). */
  prisma?: PrismaClient;
  env?: Env;
  /** Общий с cron'ом сервис платежей; без него создаётся по env. */
  payments?: Payments;
  /** ИИ (Gemini); без него создаётся по env, без ключа — запасные варианты. */
  ai?: Ai;
}

export function createApp({ webUrl, version, checkDb, prisma, env, payments, ai }: AppDeps) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render/Vercel ставят прокси: rate limit по реальному IP.
  app.use(helmet());
  app.use(
    cors({
      origin: webUrl,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get(`${API_PREFIX}/health`, async (_req, res) => {
    const dbUp = await checkDb().catch(() => false);
    const body: HealthResponse = {
      status: dbUp ? 'ok' : 'degraded',
      db: dbUp ? 'up' : 'down',
      version,
      time: new Date().toISOString(),
    };
    res.status(dbUp ? 200 : 503).json({ data: body });
  });

  if (prisma && env) {
    const pay = payments ?? createPayments(prisma, env);
    const brain = ai ?? new Ai(prisma, geminiTransport(env));
    app.use(`${API_PREFIX}/auth`, authRouter({ prisma, env, lockout: new LoginLockout() }));
    app.use(`${API_PREFIX}/users`, usersRouter({ prisma, env }));
    // Поиск раньше itemsRouter: /items/map и /items/suggest не должны попасть в /items/:id.
    app.use(API_PREFIX, searchRouter({ prisma }));
    // Раньше itemsRouter: POST /items/:id/boost (16.4).
    app.use(API_PREFIX, premiumRouter({ prisma, env, payments: pay }));
    app.use(API_PREFIX, itemsRouter({ prisma, env, ai: brain }));
    app.use(API_PREFIX, itemExtrasRouter({ prisma }));
    app.use(`${API_PREFIX}/pricing`, pricingRouter({ prisma, env }));
    app.use(`${API_PREFIX}/reports`, reportsRouter({ prisma, env }));
    app.use(`${API_PREFIX}/geo`, geoRouter());
    app.use(`${API_PREFIX}/cabinet`, cabinetRouter({ prisma, env }));
    // Раньше bookingsRouter: его /:id/:action перехватил бы /:id/dispute.
    app.use(`${API_PREFIX}/bookings`, reviewsRouter({ prisma, env }));
    app.use(API_PREFIX, recentReviewsRouter({ prisma }));
    app.use(API_PREFIX, seoRouter({ prisma }));
    app.use(`${API_PREFIX}/bookings`, handoverRouter({ prisma, env, payments: pay }));
    app.use(`${API_PREFIX}/admin/disputes`, adminDisputesRouter({ prisma, env, payments: pay }));
    app.use(`${API_PREFIX}/admin`, adminRouter({ prisma, env }));
    app.use(`${API_PREFIX}/bookings`, bookingsRouter({ prisma, env, payments: pay }));
    app.use(`${API_PREFIX}/conversations`, chatRouter({ prisma, env }));
    app.use(`${API_PREFIX}/notifications`, notificationsRouter({ prisma, env }));
    app.use(API_PREFIX, paymentsRouter({ prisma, env, payments: pay }));
    app.use(`${API_PREFIX}/telegram`, telegramLinkRouter({ prisma, env }));
    app.use(`${API_PREFIX}/bot`, botRouter({ prisma, env }));
    app.use(`${API_PREFIX}/ai`, aiRouter({ prisma, env, ai: brain }));
    app.use(`${API_PREFIX}/uploads`, uploadsRouter({ prisma, env }));
    app.use(`${API_PREFIX}/favorites`, favoritesRouter({ prisma, env }));
  }

  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Маршрут не найден' } });
  });
  app.use(errorHandler);

  return app;
}
