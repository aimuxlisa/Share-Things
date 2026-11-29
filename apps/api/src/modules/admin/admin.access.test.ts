import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { errorHandler } from '../../lib/errors';
import { signAccess } from '../auth/tokens';
import { adminRouter } from './router';

const SECRET = 'test-secret-test-secret-test-secret';

/** Права доступа админки (TASKS 17.6): роль берётся из базы, а не из токена. */
function appFor(role: 'user' | 'admin') {
  const prisma = {
    user: {
      findUnique: async () => ({ id: 'u1', role, deletedAt: null, isBlocked: false }),
    },
    auditLog: { findMany: async () => [] },
  } as unknown as PrismaClient;
  const app = express();
  app.use(express.json());
  app.use('/admin', adminRouter({ prisma, env: { JWT_ACCESS_SECRET: SECRET } as Env }));
  app.use(errorHandler);
  return app;
}

const ROUTES: [method: 'get' | 'post' | 'patch' | 'delete', path: string][] = [
  ['get', '/admin/stats'],
  ['get', '/admin/items'],
  ['post', '/admin/items/i1/block'],
  ['get', '/admin/users'],
  ['post', '/admin/users/u2/block'],
  ['get', '/admin/reports'],
  ['post', '/admin/reports/r1'],
  ['get', '/admin/categories'],
  ['post', '/admin/categories'],
  ['patch', '/admin/categories/c1'],
  ['delete', '/admin/categories/c1'],
  ['get', '/admin/promos'],
  ['post', '/admin/promos'],
  ['post', '/admin/promos/p1/disable'],
  ['get', '/admin/audit'],
];

describe('админка: доступ', () => {
  it('без токена — 401', async () => {
    const res = await request(appFor('admin')).get('/admin/stats');
    expect(res.status).toBe(401);
  });

  it.each(ROUTES)('обычный пользователь: %s %s — 403', async (method, path) => {
    // Токен с ролью admin не помогает: в базе пользователь обычный.
    const token = await signAccess({ sub: 'u1', role: 'admin' }, SECRET);
    const res = await request(appFor('user'))
      [method](path)
      .set('authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(403);
  });

  it('админ проходит проверку роли', async () => {
    const token = await signAccess({ sub: 'u1', role: 'admin' }, SECRET);
    const res = await request(appFor('admin'))
      .get('/admin/audit')
      .set('authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [] });
  });
});
