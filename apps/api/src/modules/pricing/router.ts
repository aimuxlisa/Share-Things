import { priceQuoteSchema } from '@sharethings/shared';
import { Router } from 'express';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { optionalAuth } from '../../lib/auth';
import { parse } from '../../lib/errors';
import { quote } from './quote';

/** POST /pricing/quote — предпросмотр цены на карточке (TASKS 7.2). */
export function pricingRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.post('/quote', optionalAuth(env.JWT_ACCESS_SECRET), async (req, res) => {
    const input = parse(priceQuoteSchema, req.body);
    res.json({ data: await quote(prisma, input, req.user?.id) });
  });
  return r;
}
