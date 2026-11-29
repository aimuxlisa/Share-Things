import { Router, type Request } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { forbidden, notFound } from '../../lib/errors';
import { MockProvider, YooKassaProvider, type PaymentProvider } from './provider';
import { StripeProvider } from './stripe';
import { Payments } from './service';

/** Без ключей провайдера — Mock: оплата работает офлайн (D-05). */
function pickProvider(env: Env): PaymentProvider {
  // Есть ключ Stripe — платим через Stripe, если явно не выбрана ЮKassa (D-42).
  const stripeKey = env.STRIPE_SECRET_KEY?.trim();
  if (stripeKey && env.PAYMENT_PROVIDER !== 'yookassa') return new StripeProvider(stripeKey);
  if (env.PAYMENT_PROVIDER === 'yookassa' && env.YOOKASSA_SHOP_ID && env.YOOKASSA_SECRET_KEY)
    return new YooKassaProvider(env.YOOKASSA_SHOP_ID, env.YOOKASSA_SECRET_KEY);
  return new MockProvider(env.WEB_URL);
}

export function createPayments(prisma: PrismaClient, env: Env) {
  const provider = pickProvider(env);
  return new Payments(prisma, provider, env.WEB_URL);
}

/** Адреса уведомлений ЮKassa (https://yookassa.ru/developers/using-api/webhooks). */
const YOOKASSA_V4 = [
  '185.71.76.0/27',
  '185.71.77.0/27',
  '77.75.153.0/25',
  '77.75.156.11/32',
  '77.75.156.35/32',
  '77.75.154.128/25',
];

const ipToInt = (ip: string) =>
  ip.split('.').reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0;

export function isYooKassaIp(raw: string | undefined) {
  if (!raw) return false;
  const ip = raw.replace(/^::ffff:/, '');
  if (ip.toLowerCase().startsWith('2a02:5180:')) return true;
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return false;
  return YOOKASSA_V4.some((cidr) => {
    const [base, bits] = cidr.split('/') as [string, string];
    const mask = Number(bits) === 0 ? 0 : (~0 << (32 - Number(bits))) >>> 0;
    return (ipToInt(ip) & mask) === (ipToInt(base) & mask);
  });
}

const bookingId = (req: Request) => z.string().min(1).max(64).parse(req.params.id);

/** Платежи (TASKS 9.2–9.8). */
export function paymentsRouter({
  prisma,
  env,
  payments,
}: {
  prisma: PrismaClient;
  env: Env;
  payments: Payments;
}) {
  const r = Router();

  // Вебхук без авторизации: доверяем только IP и перезапросу статуса (SPEC § 7).
  r.post('/webhooks/yookassa', async (req, res) => {
    if (payments.provider.name !== 'yookassa' || !isYooKassaIp(req.ip)) throw forbidden();
    const id = z.object({ object: z.object({ id: z.string().max(64) }) }).safeParse(req.body);
    if (id.success) await payments.sync(id.data.object.id);
    res.status(200).end();
  });

  const auth = requireAuth(prisma, env.JWT_ACCESS_SECRET);

  r.post('/payments/booking/:id', auth, async (req, res) => {
    const { kind } = z.object({ kind: z.enum(['rent', 'deposit_hold']) }).parse(req.body);
    res.json({ data: await payments.start(bookingId(req), currentUser(req).id, kind) });
  });

  /** Возврат с оплаты: на localhost вебхук не дойдёт, статус перезапрашивает сайт. */
  r.post('/payments/booking/:id/sync', auth, async (req, res) => {
    const id = bookingId(req);
    const b = await prisma.booking.findUnique({ where: { id }, select: { renterId: true } });
    if (!b || b.renterId !== currentUser(req).id) throw notFound('Бронь не найдена');
    await payments.syncBooking(id);
    res.status(204).end();
  });

  /** История платежей и журнал выплат (TASKS 9.8). */
  r.get('/payments/me', auth, async (req, res) => {
    const me = currentUser(req).id;
    const booking = { select: { id: true, number: true, item: { select: { title: true } } } };
    const [paid, payouts] = await Promise.all([
      prisma.payment.findMany({
        where: { booking: { renterId: me }, providerPaymentId: { not: null } },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { booking },
      }),
      prisma.payout.findMany({
        where: { ownerId: me },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { booking },
      }),
    ]);
    const ref = (b: { id: string; number: number; item: { title: string } } | null) =>
      b && { id: b.id, number: String(b.number).padStart(6, '0'), title: b.item.title };
    res.json({
      data: {
        payments: paid.map((p) => ({
          id: p.id,
          kind: p.kind,
          status: p.status,
          amount: Number(p.amount),
          createdAt: p.createdAt.toISOString(),
          booking: ref(p.booking),
        })),
        payouts: payouts.map((p) => ({
          id: p.id,
          status: p.status,
          amount: Number(p.amount),
          createdAt: p.createdAt.toISOString(),
          booking: ref(p.booking),
        })),
      },
    });
  });

  /** Тестовая страница оплаты Mock-провайдера. С ЮKassa не работает; в production — только с ALLOW_MOCK_PAYMENTS=true. */
  r.post('/payments/mock/:pid/:result', auth, async (req, res) => {
    const provider = payments.provider;
    if (
      !(provider instanceof MockProvider) ||
      (env.NODE_ENV === 'production' && !env.ALLOW_MOCK_PAYMENTS)
    ) {
      throw notFound();
    }
    const pid = z.string().startsWith('mock_').max(64).parse(req.params.pid);
    const ok = z.enum(['succeed', 'fail']).parse(req.params.result) === 'succeed';
    const row = await prisma.payment.findUnique({
      where: { providerPaymentId: pid },
      include: {
        booking: { select: { renterId: true } },
        subscription: { select: { userId: true } },
      },
    });
    const payer = row?.booking?.renterId ?? row?.subscription?.userId;
    if (!row || payer !== currentUser(req).id) throw notFound();
    const sub = !!row.subscriptionId;
    provider.complete(pid, ok, { capture: row.kind !== 'deposit_hold', save: sub });
    await payments.sync(pid);
    res.status(204).end();
  });

  return r;
}
