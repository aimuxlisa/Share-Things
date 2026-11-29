import {
  AI_DAILY_LIMIT,
  COMMISSION_PERCENT,
  ITEM_LIMIT,
  PREMIUM_PLANS,
  subscribeSchema,
} from '@sharethings/shared';
import { Router } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { parse } from '../../lib/errors';
import type { Payments } from '../payments/service';
import {
  boostItem,
  cancelSubscription,
  ownerFunnel,
  resumeSubscription,
  subscriptionView,
} from './service';

/** Premium (TASKS 16.1–16.6, SPEC § 7: GET /plans, /subscription/me, POST /subscription/cancel). */
export function premiumRouter({
  prisma,
  env,
  payments,
}: {
  prisma: PrismaClient;
  env: Env;
  payments: Payments;
}) {
  const r = Router();
  const auth = requireAuth(prisma, env.JWT_ACCESS_SECRET);

  // Цены и лимиты — из shared, чтобы страница /premium и сервер не расходились.
  r.get('/plans', (_req, res) => {
    res.json({
      data: {
        plans: Object.entries(PREMIUM_PLANS).map(([id, p]) => ({ id, ...p })),
        limits: {
          free: {
            items: ITEM_LIMIT.free,
            commission: COMMISSION_PERCENT.free,
            ai: AI_DAILY_LIMIT.free,
          },
          premium: {
            items: ITEM_LIMIT.premium,
            commission: COMMISSION_PERCENT.premium,
            ai: AI_DAILY_LIMIT.premium,
          },
        },
      },
    });
  });

  r.get('/subscription/me', auth, async (req, res) => {
    res.json({ data: await subscriptionView(prisma, currentUser(req).id) });
  });

  r.post('/subscription', auth, async (req, res) => {
    const { plan } = parse(subscribeSchema, req.body);
    res.json({ data: await payments.startSubscription(currentUser(req).id, plan) });
  });

  r.post('/subscription/sync', auth, async (req, res) => {
    const me = currentUser(req).id;
    await payments.syncSubscriptions(me);
    res.json({ data: await subscriptionView(prisma, me) });
  });

  r.post('/subscription/cancel', auth, async (req, res) => {
    res.json({ data: await cancelSubscription(prisma, currentUser(req).id) });
  });

  r.post('/subscription/resume', auth, async (req, res) => {
    res.json({ data: await resumeSubscription(prisma, currentUser(req).id) });
  });

  r.post('/items/:id/boost', auth, async (req, res) => {
    const id = z.string().min(1).max(64).parse(req.params.id);
    res.json({ data: await boostItem(prisma, currentUser(req).id, id) });
  });

  r.get('/analytics/owner', auth, async (req, res) => {
    res.json({ data: await ownerFunnel(prisma, currentUser(req).id) });
  });

  return r;
}
