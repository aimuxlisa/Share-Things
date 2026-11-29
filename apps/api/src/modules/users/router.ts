import { updateProfileSchema } from '@sharethings/shared';
import { Router } from 'express';
import { z } from 'zod';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { currentUser, requireAuth } from '../../lib/auth';
import { isOwnCloudinaryUrl, signUpload } from '../../lib/cloudinary';
import { badRequest, notFound, parse } from '../../lib/errors';
import { planOf } from '../../lib/plan';
import { loadMe } from '../auth/service';

export function usersRouter({ prisma, env }: { prisma: PrismaClient; env: Env }) {
  const r = Router();
  const authed = requireAuth(prisma, env.JWT_ACCESS_SECRET);

  /** Публичный профиль (TASKS 4.8): без email, телефона и других личных данных. */
  r.get('/:id', async (req, res) => {
    const id = z.string().max(64).parse(req.params.id);
    const u = await prisma.user.findUnique({
      where: { id },
      include: {
        verifications: { select: { type: true } },
        items: {
          where: { status: 'active' },
          orderBy: { createdAt: 'desc' },
          take: 12,
          include: { category: { select: { slug: true, icon: true } } },
        },
        reviewsReceived: {
          where: { publishedAt: { not: null } },
          orderBy: { publishedAt: 'desc' },
          take: 10,
          include: { author: { select: { id: true, name: true, avatarUrl: true } } },
        },
        badges: { include: { badge: true } },
      },
    });
    if (!u || u.deletedAt) throw notFound('Пользователь не найден');
    const isPremium = (await planOf(prisma, u.id)) === 'premium';

    res.json({
      data: {
        id: u.id,
        name: u.name,
        avatarUrl: u.avatarUrl,
        city: u.city,
        bio: u.bio,
        ratingAvg: u.ratingAvg,
        ratingCount: u.ratingCount,
        dealsCount: u.dealsCount,
        trustScore: u.trustScore,
        responseMinutesMedian: u.responseMinutesMedian,
        // Бейдж Premium (TASKS 16.3).
        isPremium,
        verified: u.verifications.map((v) => v.type),
        badges: u.badges.map((b) => ({
          slug: b.badge.slug,
          title: b.badge.title,
          icon: b.badge.icon,
        })),
        createdAt: u.createdAt.toISOString(),
        items: u.items.map((i) => ({
          id: i.id,
          title: i.title,
          area: i.areaLabel,
          pricePerDay: Number(i.pricePerDay),
          deposit: Number(i.deposit ?? (i.estimatedValue * 30n) / 100n),
          rating: i.ratingAvg,
          reviews: i.ratingCount,
          categoryIcon: i.category.icon,
          instantBook: i.instantBook,
        })),
        reviews: u.reviewsReceived.map((rv) => ({
          id: rv.id,
          rating: rv.rating,
          text: rv.text,
          role: rv.role,
          author: rv.author,
          publishedAt: rv.publishedAt!.toISOString(),
        })),
      },
    });
  });

  r.patch('/me', authed, async (req, res) => {
    const input = parse(
      updateProfileSchema.extend({
        avatarUrl: z.url().nullable().optional(),
        // Каналы уведомлений (TASKS 15.7).
        notifyWeb: z.boolean().optional(),
        notifyTelegram: z.boolean().optional(),
        notifyEmail: z.boolean().optional(),
      }),
      req.body,
    );
    if (input.avatarUrl && !isOwnCloudinaryUrl(env, input.avatarUrl)) {
      throw badRequest('Аватар можно загрузить только через ShareThings');
    }
    const { id } = currentUser(req);
    await prisma.user.update({ where: { id }, data: input });
    res.json({ data: await loadMe(prisma, id) });
  });

  r.post('/me/avatar/sign', authed, (req, res) => {
    res.json({ data: signUpload(env, `sharethings/avatars/${currentUser(req).id}`) });
  });

  /**
   * Удаление аккаунта (TASKS 4.9): мягкое, с обезличиванием. История сделок
   * и отзывы остаются у других участников, но без личных данных.
   */
  r.delete('/me', authed, async (req, res) => {
    const { id } = currentUser(req);
    await prisma.$transaction([
      prisma.authIdentity.deleteMany({ where: { userId: id } }),
      prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.item.updateMany({ where: { ownerId: id }, data: { status: 'paused' } }),
      prisma.favorite.deleteMany({ where: { userId: id } }),
      prisma.verification.deleteMany({ where: { userId: id } }),
      prisma.user.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          name: 'Удалённый пользователь',
          email: null,
          passwordHash: null,
          avatarUrl: null,
          bio: null,
          phone: null,
          telegramChatId: null,
        },
      }),
    ]);
    res.status(204).end();
  });

  return r;
}
