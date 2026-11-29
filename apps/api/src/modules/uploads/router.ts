import express, { Router } from 'express';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { badRequest, notFound } from '../../lib/errors';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

/** Адрес загруженного фото: через сайт (прокси /api/v1), чтобы работал CSP img-src 'self'. */
export const uploadUrl = (env: Env, id: string) => `${env.WEB_URL}/api/v1/uploads/${id}`;

/**
 * Загрузка фото в базу (D-41) — замена Cloudinary, который недоступен в регионе.
 * Браузер заранее сжимает снимок до JPEG ~1600 px, поэтому файл укладывается в 2 МБ.
 */
export function uploadsRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();

  r.post(
    '/',
    requireAuth(prisma, env.JWT_ACCESS_SECRET),
    express.raw({ type: TYPES, limit: MAX_BYTES }),
    async (req, res) => {
      const mime = String(req.headers['content-type'] ?? '').split(';')[0]!;
      if (!TYPES.includes(mime) || !Buffer.isBuffer(req.body) || !req.body.length) {
        throw badRequest('Нужна картинка JPEG, PNG или WebP до 2 МБ');
      }
      const row = await prisma.upload.create({
        data: { ownerId: currentUser(req).id, mime, data: new Uint8Array(req.body) },
        select: { id: true },
      });
      res.status(201).json({ data: { url: uploadUrl(env, row.id) } });
    },
  );

  r.get('/:id', async (req, res) => {
    const row = await prisma.upload.findUnique({ where: { id: String(req.params.id) } });
    if (!row) throw notFound('Фото не найдено');
    res.set('Content-Type', row.mime);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(Buffer.from(row.data));
  });

  return r;
}
