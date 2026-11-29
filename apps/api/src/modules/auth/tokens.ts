import { createHash, randomBytes } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';

export const ACCESS_TTL_SEC = 15 * 60;
export const REFRESH_TTL_MS = 30 * 24 * 3_600_000;

export type AccessClaims = { sub: string; role: 'user' | 'admin' };

/** Access-токен: короткий JWT, хранится только в памяти клиента (D-04). */
export async function signAccess(claims: AccessClaims, secret: string): Promise<string> {
  return new SignJWT({ role: claims.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .setIssuer('sharethings')
    .sign(new TextEncoder().encode(secret));
}

export async function verifyAccess(token: string, secret: string): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      issuer: 'sharethings',
      algorithms: ['HS256'],
    });
    if (typeof payload.sub !== 'string') return null;
    return { sub: payload.sub, role: payload.role === 'admin' ? 'admin' : 'user' };
  } catch {
    return null;
  }
}

/** Refresh-токен — случайная строка; в базе хранится только её SHA-256. */
export function newRefreshToken(): { token: string; hash: string } {
  const token = randomBytes(48).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
