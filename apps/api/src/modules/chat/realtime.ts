import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { verifyAccess } from '../auth/tokens';

/**
 * Socket.IO (TASKS 11.1). Сокет только доставляет события; запись идёт через REST,
 * чтобы проверки и маскировка были в одном месте.
 * Комнаты: user:<id> — личные события, conv:<id> — открытый тред.
 */
let io: Server | null = null;

export const room = { user: (id: string) => `user:${id}`, conv: (id: string) => `conv:${id}` };

export function emit(rooms: string | string[], event: string, data: unknown) {
  io?.to(rooms).emit(event, data);
}

export function attachRealtime(server: HttpServer, prisma: PrismaClient, env: Env) {
  io = new Server(server, {
    path: '/socket.io',
    cors: { origin: env.WEB_URL, credentials: true },
  });

  io.use(async (socket, next) => {
    const token: unknown = socket.handshake.auth.token;
    const claims =
      typeof token === 'string' ? await verifyAccess(token, env.JWT_ACCESS_SECRET) : null;
    if (!claims) return next(new Error('UNAUTHORIZED'));
    socket.data.userId = claims.sub;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    void socket.join(room.user(userId));

    socket.on('join', async (conversationId: unknown, ack?: (ok: boolean) => void) => {
      if (typeof conversationId !== 'string') return ack?.(false);
      const member = await prisma.conversationParticipant.findUnique({
        where: { conversationId_userId: { conversationId, userId } },
        select: { userId: true },
      });
      if (member) await socket.join(room.conv(conversationId));
      ack?.(!!member);
    });

    socket.on('leave', (conversationId: unknown) => {
      if (typeof conversationId === 'string') void socket.leave(room.conv(conversationId));
    });

    // «Печатает…»: только в комнату, куда сокет допущен через join.
    socket.on('typing', (conversationId: unknown) => {
      if (typeof conversationId !== 'string') return;
      const r = room.conv(conversationId);
      if (socket.rooms.has(r)) socket.to(r).emit('typing', { conversationId, userId });
    });
  });

  return io;
}
