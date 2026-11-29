import {
  availableEvents,
  BOOKING_STATUSES,
  bookingListQuerySchema,
  createBookingSchema,
  type Actor,
  type BookingStatus,
} from '@sharethings/shared';
import { Router } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { Prisma, PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { notFound, parse } from '../../lib/errors';
import type { Payments } from '../payments/service';
import { reviewState } from '../reviews/service';
import { applyEvent, createBooking } from './service';

const include = {
  item: { select: { id: true, title: true, photos: { orderBy: { position: 'asc' }, take: 1 } } },
  renter: { select: { id: true, name: true, avatarUrl: true } },
  owner: { select: { id: true, name: true, avatarUrl: true } },
  payments: { select: { kind: true, status: true }, orderBy: { createdAt: 'asc' } },
} satisfies Prisma.BookingInclude;

type Row = Prisma.BookingGetPayload<{ include: typeof include }>;

function toDto(b: Row, userId: string) {
  const role: Actor = b.ownerId === userId ? 'owner' : 'renter';
  return {
    id: b.id,
    number: String(b.number).padStart(6, '0'),
    status: b.status,
    role,
    startAt: b.startAt.toISOString(),
    endAt: b.endAt.toISOString(),
    expiresAt: b.expiresAt?.toISOString() ?? null,
    createdAt: b.createdAt.toISOString(),
    message: b.message,
    breakdown: b.priceBreakdown,
    total: Number(b.total),
    deposit: Number(b.deposit),
    item: { id: b.item.id, title: b.item.title, photoUrl: b.item.photos[0]?.url ?? null },
    renter: b.renter,
    owner: b.owner,
    counterpart: role === 'owner' ? b.renter : b.owner,
    /** Последний статус платежа каждого вида (TASKS 9.3). */
    payment: {
      rent: b.payments.findLast((p) => p.kind === 'rent')?.status ?? null,
      deposit: b.payments.findLast((p) => p.kind === 'deposit_hold')?.status ?? null,
    },
    actions: availableEvents(b.status, role).filter((e) =>
      ['approve', 'reject', 'cancel'].includes(e),
    ),
  };
}

const ACTIONS = ['approve', 'reject', 'cancel'] as const;

const CONTACT_OPEN: BookingStatus[] = ['paid', 'handed_over', 'returned', 'disputed'];

/** Брони (TASKS 8.1, 8.2, 8.6). */
export function bookingsRouter({
  prisma,
  env,
  payments,
}: {
  prisma: PrismaClient;
  env: Env;
  payments: Payments;
}) {
  const r = Router();
  r.use(requireAuth(prisma, env.JWT_ACCESS_SECRET));

  r.post('/', async (req, res) => {
    const me = currentUser(req).id;
    const input = parse(createBookingSchema, req.body);
    const created = await createBooking(prisma, me, input);
    const row = await prisma.booking.findUniqueOrThrow({ where: { id: created.id }, include });
    res.status(201).json({ data: toDto(row, me) });
  });

  r.get('/', async (req, res) => {
    const me = currentUser(req).id;
    const q = parse(bookingListQuerySchema, req.query);
    const status = z
      .enum(BOOKING_STATUSES)
      .optional()
      .parse(q.status || undefined);
    const rows = await prisma.booking.findMany({
      where: { [q.role === 'owner' ? 'ownerId' : 'renterId']: me, ...(status && { status }) },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include,
    });
    res.json({ data: rows.map((b) => toDto(b, me)) });
  });

  r.get('/:id', async (req, res) => {
    const me = currentUser(req).id;
    const b = await prisma.booking.findUnique({
      where: { id: z.string().max(64).parse(req.params.id) },
      include: {
        ...include,
        events: {
          orderBy: { createdAt: 'asc' },
          select: { to: true, createdAt: true, payload: true },
        },
        protocols: true,
        dispute: { select: { reason: true, status: true, resolution: true, capturedAmount: true } },
        item: {
          select: {
            id: true,
            title: true,
            photos: { orderBy: { position: 'asc' }, take: 1 },
            address: true,
            areaLabel: true,
            lat: true,
            lng: true,
          },
        },
        renter: { select: { id: true, name: true, avatarUrl: true, phone: true } },
        owner: { select: { id: true, name: true, avatarUrl: true, phone: true } },
      },
    });
    if (!b || (b.ownerId !== me && b.renterId !== me)) throw notFound('Бронь не найдена');
    const other = b.ownerId === me ? b.renter : b.owner;
    res.json({
      data: {
        ...toDto(b, me),
        renter: { id: b.renter.id, name: b.renter.name, avatarUrl: b.renter.avatarUrl },
        owner: { id: b.owner.id, name: b.owner.name, avatarUrl: b.owner.avatarUrl },
        counterpart: { id: other.id, name: other.name, avatarUrl: other.avatarUrl },
        // Точный адрес и телефон — только после оплаты (AC-07, TASKS 10.4).
        contact: CONTACT_OPEN.includes(b.status)
          ? {
              address: b.item.address ?? b.item.areaLabel,
              lat: b.item.lat,
              lng: b.item.lng,
              phone: other.phone,
            }
          : null,
        review: await reviewState(prisma, b.id, me),
        protocols: b.protocols.map((p) => ({
          kind: p.kind,
          photos: p.photos,
          checklist: p.checklist,
          note: p.note,
          confirmedByOwner: !!p.confirmedByOwnerAt,
          confirmedByRenter: !!p.confirmedByRenterAt,
        })),
        dispute: b.dispute && {
          reason: b.dispute.reason,
          status: b.dispute.status,
          resolution: b.dispute.resolution,
          captured: b.dispute.capturedAmount === null ? null : Number(b.dispute.capturedAmount),
        },
        events: b.events.map((e) => ({
          status: e.to,
          at: e.createdAt.toISOString(),
          payload: e.payload,
        })),
      },
    });
  });

  r.post('/:id/:action', async (req, res) => {
    const me = currentUser(req).id;
    const action = z.enum(ACTIONS).parse(req.params.action);
    const { reason } = z
      .object({ reason: z.string().trim().max(500).optional() })
      .parse(req.body ?? {});
    const id = String(req.params.id);
    const status = await applyEvent(prisma, id, action, { userId: me, reason });
    if (status === 'cancelled') {
      const b = await prisma.booking.findUniqueOrThrow({
        where: { id },
        select: { ownerId: true },
      });
      await payments.onClosed(id, b.ownerId === me ? 'owner' : 'renter');
    }
    res.json({ data: { status } });
  });

  return r;
}

/** Центр уведомлений (TASKS 8.7). */
export function notificationsRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.use(requireAuth(prisma, env.JWT_ACCESS_SECRET));

  r.get('/', async (req, res) => {
    const userId = currentUser(req).id;
    const [items, unread] = await Promise.all([
      prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 30 }),
      prisma.notification.count({ where: { userId, readAt: null } }),
    ]);
    res.json({
      data: {
        unread,
        items: items.map((n) => ({
          id: n.id,
          type: n.type,
          payload: n.payload,
          read: !!n.readAt,
          createdAt: n.createdAt.toISOString(),
        })),
      },
    });
  });

  r.post('/read', async (req, res) => {
    await prisma.notification.updateMany({
      where: { userId: currentUser(req).id, readAt: null },
      data: { readAt: new Date() },
    });
    res.status(204).end();
  });

  return r;
}
