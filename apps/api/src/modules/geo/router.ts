import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { AppError } from '../../lib/errors';
import { Nominatim } from './nominatim';

/** Центр города демо-данных для приоритета результатов поиска (D-23). */
const CITY_CENTER = { lat: 41.311, lng: 69.279 };

export function geoRouter(geo = new Nominatim()) {
  const r = Router();
  // Защищаем общий лимит Nominatim от одного клиента.
  r.use(
    rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false }),
  );

  const call = async <T>(fn: () => Promise<T>) => {
    try {
      return await fn();
    } catch {
      throw new AppError(
        502,
        'GEO_UNAVAILABLE',
        'Поиск адреса временно недоступен — поставьте точку на карте',
      );
    }
  };

  r.get('/search', async (req, res) => {
    const q = z.string().trim().min(3, 'Минимум 3 символа').max(120).parse(req.query.q);
    res.json({ data: await call(() => geo.search(q, CITY_CENTER)) });
  });

  r.get('/reverse', async (req, res) => {
    const { lat, lng } = z
      .object({
        lat: z.coerce.number().min(-90).max(90),
        lng: z.coerce.number().min(-180).max(180),
      })
      .parse(req.query);
    res.json({ data: await call(() => geo.reverse(lat, lng)) });
  });

  return r;
}
