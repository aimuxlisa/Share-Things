import { config } from 'dotenv';
import pino from 'pino';
import { createApp } from './app';
import { loadEnv } from './env';
import { createPrisma } from './lib/prisma';
import { expireStale } from './modules/bookings/service';
import { attachRealtime } from './modules/chat/realtime';
import { completeStale, sendReminders } from './modules/handover/service';
import { processOutbox } from './modules/telegram/outbox';
import { publishStale } from './modules/reviews/service';
import { createPayments } from './modules/payments/router';

config({ path: new URL('../../../.env', import.meta.url), quiet: true });

const env = loadEnv();
const log = pino({ level: env.NODE_ENV === 'production' ? 'info' : 'debug' });

const prisma = createPrisma(env.DATABASE_URL);
const payments = createPayments(prisma, env);
log.info(`Платежи: ${payments.provider.name}`);

const app = createApp({
  webUrl: env.WEB_URL,
  version: process.env.npm_package_version ?? 'dev',
  prisma,
  env,
  payments,
  checkDb: async () => {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  },
});

const server = app.listen(env.PORT, () => {
  log.info(`API: http://localhost:${env.PORT}/api/v1/health`);
});
attachRealtime(server, prisma, env);

// Cron раз в минуту: истечение броней (8.4), закрытие сделок (10.3), напоминания (10.5),
// публикация слепых отзывов через 14 дней (11.5).
const expiry = setInterval(() => {
  expireStale(prisma, (id) => payments.onClosed(id, 'system'))
    .then((n) => n && log.info(`Истекло броней: ${n}`))
    .then(() => completeStale(prisma, payments))
    .then((n) => n && log.info(`Завершено сделок: ${n}`))
    .then(() => sendReminders(prisma))
    .then(() => publishStale(prisma))
    .then(() => payments.syncPendingSubscriptions())
    .catch((e) => log.error(e));
}, 60_000);

// Продление и истечение Premium раз в час (TASKS 16.6).
const renewals = setInterval(() => {
  payments
    .renewDueSubscriptions()
    .then((n) => n && log.info(`Продлено подписок: ${n}`))
    .catch((e) => log.error(e));
}, 3_600_000);

// Outbox → Telegram каждые 10 с (TASKS 13.3).
let sending = false;
const outbox = setInterval(() => {
  if (sending) return;
  sending = true;
  processOutbox(prisma, env)
    .then((n) => n && log.info(`Отправлено в Telegram: ${n}`))
    .catch((e) => log.error(e))
    .finally(() => (sending = false));
}, 10_000);

const shutdown = async () => {
  clearInterval(expiry);
  clearInterval(renewals);
  clearInterval(outbox);
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
