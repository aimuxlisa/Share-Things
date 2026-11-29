'use client';

import { io, type Socket } from 'socket.io-client';
import { getAccessToken, refreshSession } from '@/lib/api';

/** Адрес API для WebSocket: прокси Next не держит WS, поэтому напрямую (D-33). */
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4000';

let socket: Socket | null = null;

/** Одно соединение на вкладку. Токен берётся при каждом (пере)подключении. */
export function getSocket(): Socket {
  socket ??= io(SOCKET_URL, {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    auth: (cb) => {
      const token = getAccessToken();
      if (token) cb({ token });
      else void refreshSession().then((t) => cb({ token: t }));
    },
  });
  return socket;
}

export function closeSocket() {
  socket?.disconnect();
  socket = null;
}
