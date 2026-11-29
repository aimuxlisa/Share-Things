import { createHmac, timingSafeEqual } from 'node:crypto';

const TTL_SEC = 15 * 60;

const sign = (body: string, secret: string) =>
  createHmac('sha256', secret).update(`tg-link:${body}`).digest('base64url').slice(0, 16);

/**
 * Ссылка привязки чата (TASKS 13.2): t.me/<bot>?start=link_<token>, живёт 15 минут.
 * Параметр start ограничен 64 символами [A-Za-z0-9_-], поэтому токен — userId-exp-подпись.
 */
export function createLinkToken(userId: string, secret: string, now = Date.now()) {
  const body = `${userId}-${(Math.floor(now / 1000) + TTL_SEC).toString(36)}`;
  return `${body}-${sign(body, secret)}`;
}

export function readLinkToken(token: string, secret: string, now = Date.now()): string | null {
  const m = /^([a-z0-9]+)-([a-z0-9]+)-([\w-]{16})$/.exec(token);
  if (!m) return null;
  const [, userId = '', exp = '', sig = ''] = m;
  const good = Buffer.from(sign(`${userId}-${exp}`, secret));
  const got = Buffer.from(sig);
  if (good.length !== got.length || !timingSafeEqual(good, got)) return null;
  return parseInt(exp, 36) * 1000 >= now ? userId : null;
}
