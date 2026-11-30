import { PREMIUM_PLANS, type PremiumPlanId } from '@sharethings/shared';
import type { PrismaClient } from '../../generated/prisma/client';
import { AppError, conflict, notFound } from '../../lib/errors';
import { applyEvent } from '../bookings/service';
import {
  activateSubscription,
  activeSubscription,
  failSubscriptionPayment,
} from '../premium/service';
import { newIdempotenceKey, type PaymentProvider, type ProviderStatus } from './provider';

type Kind = 'rent' | 'deposit_hold';
type Status = 'pending' | 'waiting_capture' | 'succeeded' | 'canceled' | 'refunded';

const STATUS: Record<ProviderStatus, Status> = {
  pending: 'pending',
  waiting_for_capture: 'waiting_capture',
  succeeded: 'succeeded',
  canceled: 'canceled',
};

/** Отмена за 48 ч до начала и раньше — 100 %, позже — 50 % (TASKS 9.6). */
export const FULL_REFUND_BEFORE_MS = 48 * 3_600_000;

export class Payments {
  constructor(
    private readonly prisma: PrismaClient,
    readonly provider: PaymentProvider,
    private readonly webUrl: string,
  ) {}

  /** Начать оплату аренды или холд залога (TASKS 9.2, 9.3). Возвращает ссылку на оплату. */
  async start(bookingId: string, userId: string, kind: Kind) {
    const b = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { item: { select: { title: true } }, payments: true },
    });
    if (!b || b.renterId !== userId) throw notFound('Бронь не найдена');
    if (b.status !== 'approved')
      throw conflict('INVALID_STATE', 'Оплатить можно только подтверждённую бронь');
    const amount = kind === 'rent' ? b.total : b.deposit;
    if (amount === 0n) throw conflict('NOTHING_TO_PAY', 'Платить нечего');

    const done = b.payments.find(
      (p) => p.kind === kind && (p.status === 'succeeded' || p.status === 'waiting_capture'),
    );
    if (done) throw conflict('ALREADY_PAID', 'Этот платёж уже прошёл');

    // Незавершённый платёж того же вида — отдаём его ссылку, а не создаём второй.
    const open = b.payments.find(
      (p) => p.kind === kind && p.status === 'pending' && p.providerPaymentId,
    );
    if (open) {
      const p = await this.provider.get(open.providerPaymentId!).catch(() => null);
      if (p?.status === 'pending' && p.confirmationUrl)
        return { confirmationUrl: p.confirmationUrl };
      if (p) await this.apply(open.id, p.status, p.raw);
    }

    const key = newIdempotenceKey();
    const row = await this.prisma.payment.create({
      data: { bookingId, provider: this.provider.name, kind, amount, idempotenceKey: key },
    });
    try {
      const p = await this.provider.create({
        amount: Number(amount),
        capture: kind === 'rent',
        description:
          kind === 'rent'
            ? `Аренда № ${b.number}: ${b.item.title}`
            : `Залог (холд) № ${b.number}: ${b.item.title}`,
        returnUrl: `${this.webUrl}/bookings/${b.id}?paid=${kind}`,
        idempotenceKey: key,
        metadata: { bookingId: b.id, paymentId: row.id },
      });
      await this.prisma.payment.update({
        where: { id: row.id },
        data: { providerPaymentId: p.id, raw: (p.raw ?? null) as never },
      });
      if (!p.confirmationUrl) throw new Error('Провайдер не вернул ссылку на оплату');
      return { confirmationUrl: p.confirmationUrl };
    } catch (e) {
      await this.prisma.payment.update({ where: { id: row.id }, data: { status: 'canceled' } });
      throw new AppError(502, 'PAYMENT_PROVIDER', e instanceof Error ? e.message : 'Ошибка оплаты');
    }
  }

  /**
   * Перезапрос статуса у провайдера (TASKS 9.4): вебхук и возврат на сайт не доверяют
   * присланным данным. Повторный вызов с тем же статусом ничего не меняет (AC-05).
   */
  async sync(providerPaymentId: string) {
    const row = await this.prisma.payment.findUnique({ where: { providerPaymentId } });
    if (!row) return;
    const p = await this.provider.get(providerPaymentId);
    await this.apply(row.id, p.status, p.raw, p.paymentMethodId);
  }

  async syncBooking(bookingId: string) {
    const rows = await this.prisma.payment.findMany({
      where: { bookingId, status: 'pending', providerPaymentId: { not: null } },
    });
    for (const r of rows) await this.sync(r.providerPaymentId!).catch(() => undefined);
  }

  private async apply(
    paymentId: string,
    status: ProviderStatus,
    raw: unknown,
    paymentMethodId?: string,
  ) {
    const next = STATUS[status];
    const res = await this.prisma.payment.updateMany({
      where: { id: paymentId, status: { notIn: [next, 'refunded'] } },
      data: { status: next, raw: (raw ?? null) as never },
    });
    if (res.count === 0) return; // уже обработан
    const row = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    if (row.bookingId) await this.markPaidIfComplete(row.bookingId);
    if (row.subscriptionId) {
      if (next === 'succeeded') {
        await activateSubscription(this.prisma, row.subscriptionId, paymentMethodId);
      } else if (next === 'canceled') {
        await failSubscriptionPayment(this.prisma, row.subscriptionId);
      }
    }
  }

  /**
   * Оформление Premium (TASKS 16.2): подписка ждёт оплаты, карта сохраняется для продления.
   * Незавершённая оплата того же тарифа переиспользуется — второй счёт не создаётся.
   */
  async startSubscription(userId: string, plan: PremiumPlanId) {
    if (await activeSubscription(this.prisma, userId)) {
      throw conflict('ALREADY_PREMIUM', 'Premium уже подключён');
    }
    const open = await this.prisma.payment.findFirst({
      where: {
        kind: 'subscription',
        status: 'pending',
        providerPaymentId: { not: null },
        subscription: { userId, plan, status: 'pending' },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (open?.providerPaymentId) {
      const p = await this.provider.get(open.providerPaymentId).catch(() => null);
      if (p?.status === 'pending' && p.confirmationUrl)
        return { confirmationUrl: p.confirmationUrl };
      if (p) await this.apply(open.id, p.status, p.raw, p.paymentMethodId);
    }

    const tariff = PREMIUM_PLANS[plan];
    const sub = await this.prisma.subscription.create({
      data: { userId, plan, status: 'pending', currentPeriodEnd: new Date() },
    });
    const key = newIdempotenceKey();
    const row = await this.prisma.payment.create({
      data: {
        subscriptionId: sub.id,
        provider: this.provider.name,
        kind: 'subscription',
        amount: BigInt(tariff.price),
        idempotenceKey: key,
      },
    });
    try {
      const p = await this.provider.create({
        amount: tariff.price,
        capture: true,
        savePaymentMethod: true,
        description: `ShareThings Premium: ${tariff.title.toLowerCase()}`,
        returnUrl: `${this.webUrl}/premium?paid=1`,
        idempotenceKey: key,
        metadata: { subscriptionId: sub.id, paymentId: row.id },
      });
      await this.prisma.payment.update({
        where: { id: row.id },
        data: { providerPaymentId: p.id, raw: (p.raw ?? null) as never },
      });
      if (!p.confirmationUrl) throw new Error('Провайдер не вернул ссылку на оплату');
      return { confirmationUrl: p.confirmationUrl };
    } catch (e) {
      await this.prisma.payment.update({ where: { id: row.id }, data: { status: 'canceled' } });
      await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'expired' } });
      throw new AppError(502, 'PAYMENT_PROVIDER', e instanceof Error ? e.message : 'Ошибка оплаты');
    }
  }

  /** Возврат со страницы оплаты: перезапросить незавершённые платежи подписки. */
  async syncSubscriptions(userId: string) {
    const rows = await this.prisma.payment.findMany({
      where: {
        kind: 'subscription',
        status: 'pending',
        providerPaymentId: { not: null },
        subscription: { userId },
      },
      select: { providerPaymentId: true },
    });
    for (const r of rows) {
      if (r.providerPaymentId) await this.sync(r.providerPaymentId).catch(() => undefined);
    }
  }

  /**
   * Cron: подписки, оплаченные без возврата на сайт (закрыли вкладку), — вебхука нет,
   * поэтому сами перезапрашиваем статус платежей старше 2 минут и моложе 2 суток.
   */
  async syncPendingSubscriptions(now = new Date()) {
    const rows = await this.prisma.payment.findMany({
      where: {
        kind: 'subscription',
        status: 'pending',
        providerPaymentId: { not: null },
        createdAt: {
          lte: new Date(now.getTime() - 120_000),
          gte: new Date(now.getTime() - 2 * 86_400_000),
        },
      },
      select: { providerPaymentId: true },
      take: 50,
    });
    for (const r of rows) {
      if (r.providerPaymentId) await this.sync(r.providerPaymentId).catch(() => undefined);
    }
  }

  /**
   * Cron (TASKS 16.6): истёкшие подписки продлеваются по сохранённой карте,
   * отменённые и без карты — истекают. Пока списание в обработке, повторно не списываем.
   */
  async renewDueSubscriptions(now = new Date()) {
    const due = await this.prisma.subscription.findMany({
      where: { status: 'active', currentPeriodEnd: { lte: now } },
      include: { payments: { where: { status: 'pending' }, select: { id: true } } },
      take: 50,
    });
    let renewed = 0;
    for (const sub of due) {
      if (sub.canceledAt || !sub.paymentMethodId) {
        await this.prisma.subscription.update({
          where: { id: sub.id },
          data: { status: 'expired' },
        });
        continue;
      }
      if (sub.payments.length > 0) continue;
      const tariff = PREMIUM_PLANS[sub.plan];
      const key = newIdempotenceKey();
      const row = await this.prisma.payment.create({
        data: {
          subscriptionId: sub.id,
          provider: this.provider.name,
          kind: 'subscription',
          amount: BigInt(tariff.price),
          idempotenceKey: key,
        },
      });
      try {
        const p = await this.provider.create({
          amount: tariff.price,
          capture: true,
          description: `Продление ShareThings Premium: ${tariff.title.toLowerCase()}`,
          returnUrl: `${this.webUrl}/premium`,
          idempotenceKey: key,
          metadata: { subscriptionId: sub.id, paymentId: row.id },
          paymentMethodId: sub.paymentMethodId,
        });
        await this.prisma.payment.update({
          where: { id: row.id },
          data: { providerPaymentId: p.id, raw: (p.raw ?? null) as never },
        });
        await this.apply(row.id, p.status, p.raw, p.paymentMethodId ?? sub.paymentMethodId);
        if (p.status === 'succeeded') renewed += 1;
      } catch {
        await this.prisma.payment.update({ where: { id: row.id }, data: { status: 'canceled' } });
        await failSubscriptionPayment(this.prisma, sub.id, now);
      }
    }
    return renewed;
  }

  /** approved → paid, когда аренда оплачена, а залог заморожен (или его нет). */
  private async markPaidIfComplete(bookingId: string) {
    const b = await this.prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: { payments: true },
    });
    if (b.status !== 'approved') {
      // Деньги пришли после отмены или истечения брони — сразу возвращаем.
      if (b.status === 'cancelled' || b.status === 'expired') await this.releaseAll(bookingId, 1);
      return;
    }
    const rent = b.payments.some((p) => p.kind === 'rent' && p.status === 'succeeded');
    const hold =
      b.deposit === 0n ||
      b.payments.some((p) => p.kind === 'deposit_hold' && p.status === 'waiting_capture');
    if (!rent || !hold) return;

    await applyEvent(this.prisma, bookingId, 'pay', { userId: null, actor: 'system' }).catch(
      () => undefined,
    );
    const paid = await this.prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    if (paid.status === 'paid' && !(await this.prisma.payout.findFirst({ where: { bookingId } }))) {
      await this.prisma.payout.create({
        data: { bookingId, ownerId: paid.ownerId, amount: paid.rent },
      });
    }
  }

  /** После отмены или истечения брони (TASKS 9.6): возврат аренды и снятие холда. */
  async onClosed(bookingId: string, by: 'renter' | 'owner' | 'system') {
    const b = await this.prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    const early = b.startAt.getTime() - Date.now() >= FULL_REFUND_BEFORE_MS;
    const share = by === 'renter' && !early ? 0.5 : 1;
    await this.releaseAll(bookingId, share);

    const payout = await this.prisma.payout.findFirst({ where: { bookingId } });
    if (payout) {
      if (share === 1) await this.prisma.payout.delete({ where: { id: payout.id } });
      else
        await this.prisma.payout.update({
          where: { id: payout.id },
          data: { amount: (b.rent * BigInt(Math.round((1 - share) * 100))) / 100n },
        });
    }
  }

  private async releaseAll(bookingId: string, share: number) {
    const rows = await this.prisma.payment.findMany({ where: { bookingId } });
    for (const p of rows) {
      if (!p.providerPaymentId) continue;
      if (p.status === 'waiting_capture') {
        const r = await this.provider.cancel(p.providerPaymentId, newIdempotenceKey());
        await this.prisma.payment.update({
          where: { id: p.id },
          data: { status: STATUS[r.status] },
        });
      } else if (p.status === 'succeeded' && p.kind === 'rent') {
        const amount = Math.round(Number(p.amount) * share);
        await this.provider.refund(p.providerPaymentId, amount, newIdempotenceKey());
        await this.prisma.payment.update({
          where: { id: p.id },
          data: { status: 'refunded', raw: { refundedAmount: amount } },
        });
      }
    }
  }

  /**
   * Итог по залогу (TASKS 9.5): 0 — снять холд, иначе списать сумму ущерба.
   * Вызывается при завершении сделки и решении спора (этапы 10, 17).
   */
  async settleDeposit(bookingId: string, damage: number) {
    const hold = await this.prisma.payment.findFirst({
      where: { bookingId, kind: 'deposit_hold', status: 'waiting_capture' },
    });
    if (!hold?.providerPaymentId) return;
    const amount = Math.min(damage, Number(hold.amount));
    const r =
      amount > 0
        ? await this.provider.capture(hold.providerPaymentId, amount, newIdempotenceKey())
        : await this.provider.cancel(hold.providerPaymentId, newIdempotenceKey());
    await this.prisma.payment.update({
      where: { id: hold.id },
      data: { status: STATUS[r.status], raw: { captured: amount } },
    });
  }
}
