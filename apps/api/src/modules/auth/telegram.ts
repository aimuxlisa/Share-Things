import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export type TelegramUser = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
};

/** Данные старше суток не принимаем: защита от повторного использования (SPEC § 6). */
export const TELEGRAM_MAX_AGE_SEC = 24 * 3600;

const safeEqualHex = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));

/**
 * Mini App: проверка initData.
 * secret = HMAC_SHA256(key="WebAppData", botToken); hash = HMAC_SHA256(secret, data_check_string).
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function verifyInitData(
  initData: string,
  botToken: string,
  nowSec = Math.floor(Date.now() / 1000),
): TelegramUser | null {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');

  const checkString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(checkString).digest('hex');
  if (!safeEqualHex(expected, hash)) return null;

  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || nowSec - authDate > TELEGRAM_MAX_AGE_SEC) return null;

  try {
    const user = JSON.parse(params.get('user') ?? '') as TelegramUser;
    return typeof user.id === 'number' && typeof user.first_name === 'string' ? user : null;
  } catch {
    return null;
  }
}

/**
 * Telegram Login Widget на сайте.
 * secret = SHA256(botToken); hash = HMAC_SHA256(secret, data_check_string).
 * https://core.telegram.org/widgets/login#checking-authorization
 */
export function verifyLoginWidget(
  data: Record<string, string | number | undefined>,
  botToken: string,
  nowSec = Math.floor(Date.now() / 1000),
): TelegramUser | null {
  const { hash, ...fields } = data;
  if (typeof hash !== 'string') return null;

  const checkString = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secret = createHash('sha256').update(botToken).digest();
  const expected = createHmac('sha256', secret).update(checkString).digest('hex');
  if (!safeEqualHex(expected, hash)) return null;

  const authDate = Number(fields.auth_date);
  if (!Number.isFinite(authDate) || nowSec - authDate > TELEGRAM_MAX_AGE_SEC) return null;

  return {
    id: Number(fields.id),
    first_name: String(fields.first_name),
    last_name: fields.last_name === undefined ? undefined : String(fields.last_name),
    username: fields.username === undefined ? undefined : String(fields.username),
    photo_url: fields.photo_url === undefined ? undefined : String(fields.photo_url),
  };
}
