import type { NextConfig } from 'next';

/** Адрес Express API для сервера Next (D-33). Браузер ходит на /api/v1 этого же сайта. */
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

const dev = process.env.NODE_ENV !== 'production';
/** Чат в реальном времени ходит напрямую к API (socket.io), поэтому его адрес нужен в connect-src. */
const socket = process.env.NEXT_PUBLIC_SOCKET_URL?.replace(/\/$/, '');
const socketSrc = socket ? ` ${socket} ${socket.replace(/^http/, 'ws')}` : '';

/**
 * Политика безопасности контента (TASKS 19.6). 'unsafe-inline' для скриптов нужен Next
 * (инлайн-данные гидратации) и виджетам входа; внешние источники — только перечисленные.
 * frame-ancestors разрешает Telegram: Mini App на web.telegram.org открывает сайт во фрейме.
 */
const CSP = [
  "default-src 'self'",
  // 'unsafe-eval': виджет входа Telegram вычисляет data-onauth через eval (D-39).
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://telegram.org https://accounts.google.com",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://upload.wikimedia.org https://thumb.wikimedia.org https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://t.me https://*.telegram.org https://*.googleusercontent.com",
  "font-src 'self' data:",
  `connect-src 'self' https://api.cloudinary.com https://accounts.google.com${socketSrc}${dev ? ' ws: wss:' : ''}`,
  'frame-src https://oauth.telegram.org https://accounts.google.com',
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org",
].join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CSP },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Камера — фото-протокол, геолокация — «рядом», гироскоп — параллакс 3D-hero.
  {
    key: 'Permissions-Policy',
    value:
      'camera=(self), geolocation=(self), gyroscope=(self), accelerometer=(self), microphone=()',
  },
  ...(dev
    ? []
    : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
];

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@sharethings/shared'],
  poweredByHeader: false,
  // Dev-сервер через туннель cloudflared для Mini App (TASKS 12.7).
  allowedDevOrigins: ['*.trycloudflare.com'],
  // Прокси API через сайт: cookie сессии первого уровня, без CORS,
  // работает одинаково на localhost, в туннеле и на Vercel.
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${API_URL}/api/v1/:path*` }];
  },
};

export default config;
