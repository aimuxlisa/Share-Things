import { sendMessageSchema, startConversationSchema } from '@sharethings/shared';
import { Router } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { signUpload } from '../../lib/cloudinary';
import { notFound, parse } from '../../lib/errors';
import { photoUrl } from '../handover/service';
import {
  bookingConversation,
  contactsOpen,
  itemConversation,
  loadMembership,
  markRead,
  messageDto,
  sendMessage,
} from './service';

const PAGE = 50;

/** Чат (TASKS 11.2): диалоги, сообщения, прочтение. Реальное время — realtime.ts. */
export function chatRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  r.use(requireAuth(prisma, env.JWT_ACCESS_SECRET));

  r.post('/photos/sign', (req, res) => {
    res.json({ data: signUpload(env, `sharethings/chat/${currentUser(req).id}`) });
  });

  r.get('/', async (req, res) => {
    const me = currentUser(req).id;
    const rows = await prisma.conversation.findMany({
      where: { participants: { some: { userId: me } } },
      orderBy: { lastMessageAt: 'desc' },
      take: 100,
      include: {
        participants: {
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        },
        item: {
          select: { id: true, title: true, photos: { orderBy: { position: 'asc' }, take: 1 } },
        },
        booking: { select: { id: true, number: true, status: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    // Непрочитанные одним запросом: сообщения других после моего lastReadAt.
    const unread = await Promise.all(
      rows.map((c) => {
        const mine = c.participants.find((p) => p.userId === me);
        return prisma.message.count({
          where: {
            conversationId: c.id,
            senderId: { not: me },
            isSystem: false,
            ...(mine?.lastReadAt && { createdAt: { gt: mine.lastReadAt } }),
          },
        });
      }),
    );
    res.json({
      data: rows.map((c, i) => {
        const other = c.participants.find((p) => p.userId !== me)?.user ?? null;
        const last = c.messages[0];
        return {
          id: c.id,
          counterpart: other,
          item: c.item && {
            id: c.item.id,
            title: c.item.title,
            photoUrl: c.item.photos[0]?.url ?? null,
          },
          booking: c.booking && {
            id: c.booking.id,
            number: String(c.booking.number).padStart(6, '0'),
            status: c.booking.status,
          },
          last: last ? messageDto(last) : null,
          unread: unread[i],
          lastMessageAt: c.lastMessageAt.toISOString(),
        };
      }),
    });
  });

  r.post('/', async (req, res) => {
    const me = currentUser(req).id;
    const input = parse(startConversationSchema, req.body);
    let id: string;
    if ('bookingId' in input) {
      const b = await prisma.booking.findUnique({
        where: { id: input.bookingId },
        select: { ownerId: true, renterId: true },
      });
      if (!b || (b.ownerId !== me && b.renterId !== me)) throw notFound('Бронь не найдена');
      id = await bookingConversation(prisma, input.bookingId);
    } else {
      id = await itemConversation(prisma, input.itemId, me);
    }
    res.status(201).json({ data: { id } });
  });

  r.get('/:id', async (req, res) => {
    const me = currentUser(req).id;
    const c = await loadMembership(prisma, String(req.params.id), me);
    const q = z.object({ before: z.iso.datetime().optional() }).parse(req.query);
    const [rows, meta] = await Promise.all([
      prisma.message.findMany({
        where: {
          conversationId: c.id,
          ...(q.before && { createdAt: { lt: new Date(q.before) } }),
        },
        orderBy: { createdAt: 'desc' },
        take: PAGE + 1,
      }),
      prisma.conversation.findUniqueOrThrow({
        where: { id: c.id },
        include: {
          participants: {
            include: { user: { select: { id: true, name: true, avatarUrl: true } } },
          },
          item: { select: { id: true, title: true } },
          booking: { select: { id: true, number: true, status: true } },
        },
      }),
    ]);
    const other = meta.participants.find((p) => p.userId !== me);
    res.json({
      data: {
        id: c.id,
        me,
        counterpart: other?.user ?? null,
        /** Для галочек «прочитано» у моих сообщений. */
        counterpartReadAt: other?.lastReadAt?.toISOString() ?? null,
        item: meta.item,
        booking: meta.booking && {
          id: meta.booking.id,
          number: String(meta.booking.number).padStart(6, '0'),
          status: meta.booking.status,
        },
        contactsOpen: contactsOpen(meta.booking?.status),
        hasMore: rows.length > PAGE,
        messages: rows.slice(0, PAGE).reverse().map(messageDto),
      },
    });
  });

  r.post('/:id/messages', async (req, res) => {
    const input = parse(
      sendMessageSchema.safeExtend({ attachments: z.array(photoUrl(env)).max(4).default([]) }),
      req.body,
    );
    const m = await sendMessage(prisma, String(req.params.id), currentUser(req).id, input);
    res.status(201).json({ data: m });
  });

  r.post('/:id/read', async (req, res) => {
    await markRead(prisma, String(req.params.id), currentUser(req).id);
    res.status(204).end();
  });

  return r;
}
