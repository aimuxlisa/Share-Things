import { Router } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth, requireRole } from '../../lib/auth';
import { signUpload } from '../../lib/cloudinary';
import { notFound, parse } from '../../lib/errors';
import type { Payments } from '../payments/service';
import {
  completeBooking,
  confirmProtocol,
  disputeInput,
  openDispute,
  protocolInput,
  resolveDispute,
  saveProtocol,
} from './service';

type Deps = { prisma: PrismaClient; env: Env; payments: Payments };

const kindSchema = z.enum(['handover', 'return']);

/** Протоколы, закрытие сделки и споры (TASKS 10.1–10.3, 10.6). Монтируется на /bookings. */
export function handoverRouter({ prisma, env, payments }: Deps) {
  const r = Router();
  r.use(requireAuth(prisma, env.JWT_ACCESS_SECRET));

  r.post('/photos/sign', (req, res) => {
    res.json({ data: signUpload(env, `sharethings/protocols/${currentUser(req).id}`) });
  });

  r.put('/:id/protocols/:kind', async (req, res) => {
    const kind = kindSchema.parse(req.params.kind);
    const input = parse(protocolInput(env), req.body);
    await saveProtocol(prisma, String(req.params.id), currentUser(req).id, kind, input);
    res.status(204).end();
  });

  r.post('/:id/protocols/:kind/confirm', async (req, res) => {
    const kind = kindSchema.parse(req.params.kind);
    const status = await confirmProtocol(prisma, String(req.params.id), currentUser(req).id, kind);
    res.json({ data: { status } });
  });

  r.post('/:id/complete', async (req, res) => {
    const id = String(req.params.id);
    const b = await prisma.booking.findUnique({ where: { id }, select: { ownerId: true } });
    if (!b || b.ownerId !== currentUser(req).id) throw notFound('Бронь не найдена');
    const status = await completeBooking(prisma, payments, id, { userId: b.ownerId });
    res.json({ data: { status } });
  });

  r.post('/:id/dispute', async (req, res) => {
    const input = parse(disputeInput(env), req.body);
    const status = await openDispute(prisma, String(req.params.id), currentUser(req).id, input);
    res.json({ data: { status } });
  });

  return r;
}

/** Споры для админа (TASKS 10.6). Полный интерфейс — этап 17. */
export function adminDisputesRouter({ prisma, env, payments }: Deps) {
  const r = Router();
  r.use(requireAuth(prisma, env.JWT_ACCESS_SECRET), requireRole('admin'));

  r.get('/', async (_req, res) => {
    const rows = await prisma.dispute.findMany({
      where: { status: 'open' },
      orderBy: { createdAt: 'asc' },
      include: { booking: { select: { id: true, number: true, deposit: true } } },
    });
    res.json({
      data: rows.map((d) => ({
        id: d.id,
        reason: d.reason,
        aiSummary: d.aiSummary,
        createdAt: d.createdAt.toISOString(),
        booking: {
          id: d.booking.id,
          number: String(d.booking.number).padStart(6, '0'),
          deposit: Number(d.booking.deposit),
        },
      })),
    });
  });

  r.post('/:id/resolve', async (req, res) => {
    const input = parse(
      z.object({
        capture: z.number().int().min(0),
        resolution: z.string().trim().min(5).max(2000),
      }),
      req.body,
    );
    const adminId = currentUser(req).id;
    await resolveDispute(prisma, payments, String(req.params.id), adminId, input);
    // Журнал действий админа (TASKS 17.5).
    await prisma.auditLog.create({
      data: {
        adminId,
        action: 'dispute.resolve',
        target: String(req.params.id),
        payload: { capture: input.capture, resolution: input.resolution },
      },
    });
    res.status(204).end();
  });

  return r;
}
