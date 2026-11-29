import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { PrismaClient } from '../generated/prisma/client';
import { verifyAccess } from '../modules/auth/tokens';
import { AppError, forbidden, unauthorized } from './errors';

export type AuthUser = { id: string; role: 'user' | 'admin' };

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

/**
 * Проверяет Bearer access-токен и что пользователь не удалён и не заблокирован.
 * Обращение к базе на каждый запрос — цена мгновенной блокировки (этап 17).
 */
export function requireAuth(prisma: PrismaClient, secret: string): RequestHandler {
  return async (req, _res, next) => {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw unauthorized();
    const claims = await verifyAccess(token, secret);
    if (!claims) throw new AppError(401, 'TOKEN_INVALID', 'Сессия истекла, войдите снова');
    const user = await prisma.user.findUnique({
      where: { id: claims.sub },
      select: { id: true, role: true, deletedAt: true, isBlocked: true },
    });
    if (!user || user.deletedAt) throw unauthorized('Аккаунт не найден');
    if (user.isBlocked) throw new AppError(403, 'BLOCKED', 'Аккаунт заблокирован');
    req.user = { id: user.id, role: user.role };
    next();
  };
}

/** Если есть валидный токен — выставляет req.user, иначе пропускает как гостя. */
export function optionalAuth(secret: string): RequestHandler {
  return async (req, _res, next) => {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) {
      const claims = await verifyAccess(header.slice(7), secret);
      if (claims) req.user = { id: claims.sub, role: claims.role };
    }
    next();
  };
}

export function requireRole(role: AuthUser['role']): RequestHandler {
  return (req, _res, next) => {
    if (req.user?.role !== role) throw forbidden();
    next();
  };
}

/**
 * Защита от CSRF для эндпоинтов, где авторизует cookie (refresh, logout):
 * другой сайт не может выставить заголовок без CORS-разрешения.
 */
export function requireCsrfHeader(req: Request, _res: Response, next: NextFunction) {
  if (req.get('x-requested-with') !== 'sharethings') {
    throw new AppError(403, 'CSRF', 'Запрос отклонён');
  }
  next();
}

/** req.user после requireAuth. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw unauthorized();
  return req.user;
}
