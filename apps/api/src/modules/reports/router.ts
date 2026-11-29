import { reportSchema } from '@sharethings/shared';
import { Router } from 'express';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { conflict, parse } from '../../lib/errors';

/** Жалобы (TASKS 7.11, 11.6). Разбор — в админке (этап 17). */
export function reportsRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.post('/', requireAuth(prisma, env.JWT_ACCESS_SECRET), async (req, res) => {
    const input = parse(reportSchema, req.body);
    const reporterId = currentUser(req).id;
    const open = await prisma.report.findFirst({
      where: { reporterId, targetType: input.targetType, targetId: input.targetId, status: 'open' },
      select: { id: true },
    });
    if (open) throw conflict('ALREADY_REPORTED', 'Вы уже пожаловались — модератор скоро посмотрит');
    await prisma.report.create({
      data: {
        reporterId,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.details ? `${input.reason}: ${input.details}` : input.reason,
      },
    });
    res.status(201).json({ data: { ok: true } });
  });
  return r;
}
