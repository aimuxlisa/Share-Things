import { ITEM_CONDITIONS } from '@sharethings/shared';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, optionalAuth, requireAuth, requireRole } from '../../lib/auth';
import { notFound, parse } from '../../lib/errors';
import { photoUrl } from '../handover/service';
import type { Ai } from './client';
import {
  aiAssistant,
  aiDamageCheck,
  aiDescribe,
  aiDisputeSummary,
  aiPrice,
  aiSearch,
} from './service';

/** /ai/* (SPEC § 7): каждая функция работает и без ключа — через запасной вариант или 503. */
export function aiRouter({ prisma, env, ai }: { prisma: PrismaClient; env: Env; ai: Ai }) {
  const r = Router();
  // Только свои Cloudinary-URL или data:URL в разработке: сервер не ходит по чужим адресам.
  const photo = photoUrl(env);
  // Гости не учитываются в AiUsage — ограничиваем по IP.
  r.use(
    rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false }),
  );
  const authed = requireAuth(prisma, env.JWT_ACCESS_SECRET);
  const maybe = optionalAuth(env.JWT_ACCESS_SECRET);

  r.get('/status', (_req, res) => void res.json({ data: { enabled: ai.enabled } }));

  r.post('/search', maybe, async (req, res) => {
    const { q } = parse(z.object({ q: z.string().trim().min(2).max(200) }), req.body);
    res.json({ data: await aiSearch(prisma, ai, q, req.user?.id) });
  });

  r.post('/describe', authed, async (req, res) => {
    const body = parse(
      z.object({
        photos: z.array(photo).min(1).max(4),
        hint: z.string().trim().max(60).optional(),
      }),
      req.body,
    );
    res.json({ data: await aiDescribe(prisma, ai, body.photos, body.hint, currentUser(req).id) });
  });

  r.post('/price', authed, async (req, res) => {
    const body = parse(
      z.object({
        categoryId: z.string().max(64),
        title: z.string().trim().max(120).optional(),
        condition: z.enum(ITEM_CONDITIONS).optional(),
        estimatedValue: z.number().int().positive().max(100_000_000_00).optional(),
      }),
      req.body,
    );
    const data = await aiPrice(prisma, ai, body, currentUser(req).id);
    if (!data) throw notFound('Недостаточно данных для подсказки: укажите стоимость вещи');
    res.json({ data });
  });

  r.post('/assistant', maybe, async (req, res) => {
    const { question, history } = parse(
      z.object({
        question: z.string().trim().min(1).max(2000),
        history: z
          .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(4000) }))
          .max(10)
          .default([]),
      }),
      req.body,
    );
    res.json({ data: await aiAssistant(ai, question, req.user?.id, history) });
  });

  r.post('/damage-check/:bookingId', authed, async (req, res) => {
    const id = z.string().max(64).parse(req.params.bookingId);
    res.json({ data: await aiDamageCheck(prisma, ai, id, currentUser(req).id) });
  });

  r.post('/dispute-summary/:disputeId', authed, requireRole('admin'), async (req, res) => {
    const id = z.string().max(64).parse(req.params.disputeId);
    res.json({ data: await aiDisputeSummary(prisma, ai, id) });
  });

  return r;
}
