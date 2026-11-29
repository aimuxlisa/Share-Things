import { createHash, createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { LoginLockout } from './lockout';
import { verifyInitData, verifyLoginWidget } from './telegram';
import { hashToken, newRefreshToken, signAccess, verifyAccess } from './tokens';

const BOT = '123456:TEST-token';
const NOW = 1_800_000_000;

function signInitData(fields: Record<string, string>, token = BOT) {
  const check = Object.entries(fields)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = createHmac('sha256', secret).update(check).digest('hex');
  return new URLSearchParams({ ...fields, hash }).toString();
}

function signWidget(fields: Record<string, string | number>, token = BOT) {
  const check = Object.entries(fields)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secret = createHash('sha256').update(token).digest();
  return { ...fields, hash: createHmac('sha256', secret).update(check).digest('hex') };
}

const tgUser = JSON.stringify({ id: 42, first_name: 'Аня', username: 'anya' });

describe('Telegram Mini App initData', () => {
  it('верная подпись → пользователь', () => {
    const data = signInitData({ auth_date: String(NOW - 60), user: tgUser, query_id: 'q' });
    expect(verifyInitData(data, BOT, NOW)).toMatchObject({ id: 42, first_name: 'Аня' });
  });
  it('чужой токен бота → null', () => {
    const data = signInitData({ auth_date: String(NOW), user: tgUser }, '999:OTHER');
    expect(verifyInitData(data, BOT, NOW)).toBeNull();
  });
  it('подменённый пользователь → null', () => {
    const data = signInitData({ auth_date: String(NOW), user: tgUser }).replace('42', '43');
    expect(verifyInitData(data, BOT, NOW)).toBeNull();
  });
  it('старше суток → null', () => {
    const data = signInitData({ auth_date: String(NOW - 25 * 3600), user: tgUser });
    expect(verifyInitData(data, BOT, NOW)).toBeNull();
  });
  it('без hash → null', () => {
    expect(verifyInitData(`auth_date=${NOW}&user=${tgUser}`, BOT, NOW)).toBeNull();
  });
});

describe('Telegram Login Widget', () => {
  it('верная подпись → пользователь', () => {
    const data = signWidget({ id: 42, first_name: 'Аня', auth_date: NOW - 10 });
    expect(verifyLoginWidget(data, BOT, NOW)).toMatchObject({ id: 42, first_name: 'Аня' });
  });
  it('изменённое имя → null', () => {
    const data = { ...signWidget({ id: 42, first_name: 'Аня', auth_date: NOW }), first_name: 'Х' };
    expect(verifyLoginWidget(data, BOT, NOW)).toBeNull();
  });
  it('hash не той длины → null без исключения', () => {
    expect(verifyLoginWidget({ id: 1, auth_date: NOW, hash: 'abc' }, BOT, NOW)).toBeNull();
  });
});

describe('токены', () => {
  const SECRET = 'x'.repeat(48);
  it('access: подпись и проверка', async () => {
    const t = await signAccess({ sub: 'u1', role: 'admin' }, SECRET);
    expect(await verifyAccess(t, SECRET)).toEqual({ sub: 'u1', role: 'admin' });
  });
  it('access: чужой секрет → null', async () => {
    const t = await signAccess({ sub: 'u1', role: 'user' }, SECRET);
    expect(await verifyAccess(t, 'y'.repeat(48))).toBeNull();
  });
  it('refresh: в базе хранится хэш, не токен', () => {
    const { token, hash } = newRefreshToken();
    expect(token).not.toBe(hash);
    expect(hashToken(token)).toBe(hash);
    expect(token.length).toBeGreaterThanOrEqual(60);
  });
});

describe('LoginLockout', () => {
  it('10 неудач за 15 минут блокируют, по истечении окна — снова можно', () => {
    let now = 0;
    const lock = new LoginLockout(10, 15 * 60_000, () => now);
    for (let i = 0; i < 9; i++) lock.fail('a@b.uz');
    expect(lock.lockedFor('a@b.uz')).toBe(0);
    lock.fail('a@b.uz');
    expect(lock.lockedFor('a@b.uz')).toBe(15 * 60_000);
    now += 15 * 60_000 + 1;
    expect(lock.lockedFor('a@b.uz')).toBe(0);
  });
  it('успешный вход сбрасывает счётчик', () => {
    const lock = new LoginLockout(2);
    lock.fail('k');
    lock.reset('k');
    lock.fail('k');
    expect(lock.lockedFor('k')).toBe(0);
  });
});
