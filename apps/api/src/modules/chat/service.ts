import {
  BOOKING_STATUS_META,
  maskContacts,
  type BookingStatus,
  type SendMessageInput,
} from '@sharethings/shared';
import type { PrismaClient } from '../../generated/prisma/client';
import { forbidden, notFound } from '../../lib/errors';
import { emit, room } from './realtime';
import { moderateRules } from '../ai/fallback';

/** С этих статусов контакты в чате брони не маскируются (AC-08). */
const OPEN: BookingStatus[] = ['paid', 'handed_over', 'returned', 'disputed', 'completed'];

export const contactsOpen = (status: BookingStatus | null | undefined) =>
  !!status && OPEN.includes(status);

/** Чат брони: создаётся при первой нужде, участники — владелец и арендатор. */
export async function bookingConversation(prisma: PrismaClient, bookingId: string) {
  const existing = await prisma.conversation.findUnique({
    where: { bookingId },
    select: { id: true },
  });
  if (existing) return existing.id;
  const b = await prisma.booking.findUniqueOrThrow({
    where: { id: bookingId },
    select: { itemId: true, ownerId: true, renterId: true },
  });
  try {
    const c = await prisma.conversation.create({
      data: {
        bookingId,
        itemId: b.itemId,
        participants: { create: [{ userId: b.ownerId }, { userId: b.renterId }] },
      },
    });
    return c.id;
  } catch {
    // Параллельный запрос успел создать — берём его (bookingId уникален).
    return (await prisma.conversation.findUniqueOrThrow({ where: { bookingId } })).id;
  }
}

/** Вопрос владельцу до брони: один диалог на пару «вещь + арендатор». */
export async function itemConversation(prisma: PrismaClient, itemId: string, userId: string) {
  const item = await prisma.item.findUnique({
    where: { id: itemId },
    select: { ownerId: true, status: true },
  });
  if (!item || item.status !== 'active') throw notFound('Объявление не найдено');
  if (item.ownerId === userId) throw forbidden('Это ваше объявление');
  const existing = await prisma.conversation.findFirst({
    where: { itemId, bookingId: null, participants: { some: { userId } } },
    select: { id: true },
  });
  if (existing) return existing.id;
  const c = await prisma.conversation.create({
    data: {
      itemId,
      participants: { create: [{ userId: item.ownerId }, { userId }] },
    },
  });
  return c.id;
}

export async function loadMembership(prisma: PrismaClient, conversationId: string, userId: string) {
  const c = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      participants: true,
      booking: { select: { id: true, status: true } },
    },
  });
  if (!c || !c.participants.some((p) => p.userId === userId)) {
    throw notFound('Диалог не найден');
  }
  return c;
}

export type MessageDto = {
  id: string;
  conversationId: string;
  senderId: string | null;
  text: string;
  attachments: string[];
  isSystem: boolean;
  flagged: boolean;
  createdAt: string;
};

export const messageDto = (m: {
  id: string;
  conversationId: string;
  senderId: string | null;
  text: string;
  attachments: string[];
  isSystem: boolean;
  flagged: boolean;
  createdAt: Date;
}): MessageDto => ({ ...m, createdAt: m.createdAt.toISOString() });

/** Отправка (TASKS 11.2, 11.3): до оплаты контакты маскируются, сообщение помечается. */
export async function sendMessage(
  prisma: PrismaClient,
  conversationId: string,
  userId: string,
  input: SendMessageInput,
) {
  const c = await loadMembership(prisma, conversationId, userId);
  const masked = contactsOpen(c.booking?.status)
    ? { text: input.text, flagged: false }
    : maskContacts(input.text);
  // TASKS 14.6: запрещённое в чате помечается для модерации (регулярки, без задержки на ИИ).
  if (!moderateRules(masked.text).allowed) masked.flagged = true;
  const now = new Date();
  const [m] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId,
        senderId: userId,
        text: masked.text,
        attachments: input.attachments,
        flagged: masked.flagged,
        createdAt: now,
      },
    }),
    prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now } }),
    prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId } },
      data: { lastReadAt: now },
    }),
    ...c.participants
      .filter((p) => p.userId !== userId)
      .map((p) =>
        prisma.outbox.create({
          data: { type: 'notify.chat.message', payload: { userId: p.userId, conversationId } },
        }),
      ),
  ]);
  const dto = messageDto(m);
  emit(
    [room.conv(conversationId), ...c.participants.map((p) => room.user(p.userId))],
    'message:new',
    dto,
  );
  return dto;
}

export async function markRead(prisma: PrismaClient, conversationId: string, userId: string) {
  await loadMembership(prisma, conversationId, userId);
  const at = new Date();
  await prisma.conversationParticipant.update({
    where: { conversationId_userId: { conversationId, userId } },
    data: { lastReadAt: at },
  });
  emit(room.conv(conversationId), 'message:read', {
    conversationId,
    userId,
    at: at.toISOString(),
  });
}

/** Системное сообщение о смене статуса брони (TASKS 11.4). Ошибка чата не ломает бронь. */
export async function systemMessage(
  prisma: PrismaClient,
  bookingId: string,
  status: BookingStatus,
) {
  try {
    const conversationId = await bookingConversation(prisma, bookingId);
    const m = await prisma.message.create({
      data: {
        conversationId,
        senderId: null,
        isSystem: true,
        text: `Статус брони: ${BOOKING_STATUS_META[status].label}`,
      },
    });
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: m.createdAt },
    });
    emit(room.conv(conversationId), 'message:new', messageDto(m));
  } catch {
    // чат вторичен
  }
}
