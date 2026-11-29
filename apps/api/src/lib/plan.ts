import type { Plan } from '@sharethings/shared';
import type { PrismaClient } from '../generated/prisma/client';

/** Тариф пользователя: активная подписка Premium или Free (PRD § 6.8). */
export async function planOf(prisma: PrismaClient, userId: string): Promise<Plan> {
  const sub = await prisma.subscription.findFirst({
    where: { userId, status: 'active', currentPeriodEnd: { gt: new Date() } },
    select: { id: true },
  });
  return sub ? 'premium' : 'free';
}
