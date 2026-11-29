import { Router } from 'express';
import type { PrismaClient } from '../../generated/prisma/client';

/** Адреса для sitemap.xml (TASKS 19.3): опубликованные вещи и их владельцы. */
export function seoRouter({ prisma }: { prisma: PrismaClient }) {
  const r = Router();
  r.get('/sitemap', async (_req, res) => {
    const items = await prisma.item.findMany({
      where: { status: 'active', owner: { isBlocked: false, deletedAt: null } },
      select: { id: true, ownerId: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 5000,
    });
    const owners = [...new Set(items.map((i) => i.ownerId))];
    res.set('Cache-Control', 'public, max-age=3600');
    res.json({
      data: {
        items: items.map((i) => ({ id: i.id, updatedAt: i.updatedAt.toISOString() })),
        users: owners,
      },
    });
  });
  return r;
}
