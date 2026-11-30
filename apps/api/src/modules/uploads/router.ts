import express, { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { AppError, badRequest, notFound } from '../../lib/errors';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;
/** Не больше 300 фото на аккаунт (~100 МБ): бесплатная база Neon — 0,5 ГБ. */
const MAX_PER_USER = 300;

/** Проверка по первым байтам: тип из заголовка можно подделать. */
function isImage(buf: Buffer) {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true; // JPEG
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return true; // PNG
  return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
}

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
    rateLimit({
      windowMs: 3_600_000,
      limit: 60,
      keyGenerator: (req) => currentUser(req).id,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
    express.raw({ type: TYPES, limit: MAX_BYTES }),
    async (req, res) => {
      const mime = String(req.headers['content-type'] ?? '').split(';')[0]!;
      if (!TYPES.includes(mime) || !Buffer.isBuffer(req.body) || !isImage(req.body)) {
        throw badRequest('Нужна картинка JPEG, PNG или WebP до 2 МБ');
      }
      const owned = await prisma.upload.count({ where: { ownerId: currentUser(req).id } });
      if (owned >= MAX_PER_USER) throw new AppError(429, 'UPLOAD_LIMIT', 'Достигнут лимит фото');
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
