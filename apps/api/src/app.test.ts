import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from '@sharethings/shared';
import { createApp } from './app';

const make = (checkDb: () => Promise<boolean>) =>
  createApp({ webUrl: 'http://localhost:3000', version: 'test', checkDb });

describe('GET /api/v1/health', () => {
  it('200 и db=up, когда база отвечает', async () => {
    const res = await request(make(async () => true)).get('/api/v1/health');
    expect(res.status).toBe(200);
    const body = healthResponseSchema.parse(res.body.data);
    expect(body).toMatchObject({ status: 'ok', db: 'up' });
  });

  it('503 и db=down, когда база недоступна', async () => {
    const res = await request(
      make(async () => {
        throw new Error('connection refused');
      }),
    ).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.data).toMatchObject({ status: 'degraded', db: 'down' });
  });
});

describe('общие правила', () => {
  it('неизвестный маршрут → 404 в едином формате ошибки', async () => {
    const res = await request(make(async () => true)).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Маршрут не найден' } });
  });

  it('CORS разрешает только адрес сайта', async () => {
    const res = await request(make(async () => true))
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  it('helmet выставляет защитные заголовки', async () => {
    const res = await request(make(async () => true)).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
