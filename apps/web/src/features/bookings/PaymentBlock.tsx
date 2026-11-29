'use client';

import { formatMoney } from '@sharethings/shared';
import { Check, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toaster';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { haptic } from '@/features/telegram/tma';
import { useMainButton } from '@/features/telegram/useMainButton';
import type { Booking, PayStatus } from './types';

const DEPOSIT_TEXT: Partial<Record<PayStatus, string>> = {
  waiting_capture: 'Залог заморожен на карте',
  canceled: 'Холд залога снят',
  succeeded: 'Залог списан в счёт ущерба',
};

/**
 * Оплата брони (TASKS 9.2, 9.3): два шага — аренда списывается, залог замораживается.
 * После возврата с оплаты (?paid=) статус перезапрашивается у провайдера.
 */
export function PaymentBlock({ booking: b, onChange }: { booking: Booking; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('paid')) return;
    url.searchParams.delete('paid');
    window.history.replaceState(null, '', url);
    void api(`/payments/booking/${b.id}/sync`, { method: 'POST' })
      .catch(() => undefined)
      .then(onChange);
  }, [b.id, onChange]);

  const pay = async (kind: 'rent' | 'deposit_hold') => {
    setBusy(kind);
    try {
      const { confirmationUrl } = await api<{ confirmationUrl: string }>(
        `/payments/booking/${b.id}`,
        { method: 'POST', body: { kind } },
      );
      window.location.assign(confirmationUrl);
    } catch (e) {
      haptic('error');
      toast.error(e instanceof ApiError ? e.message : 'Не удалось начать оплату');
      setBusy(null);
      onChange();
    }
  };

  const payable = b.status === 'approved' && b.role === 'renter';
  const rentDone = b.payment.rent === 'succeeded';
  const depositDone = b.deposit === 0 || b.payment.deposit === 'waiting_capture';
  // В Mini App следующий шаг оплаты дублируется нижней кнопкой Telegram.
  const next = !payable ? null : !rentDone ? 'rent' : !depositDone ? 'deposit_hold' : null;
  useMainButton(
    next && {
      text:
        next === 'rent'
          ? `Оплатить ${formatMoney(b.total)}`
          : `Заморозить залог ${formatMoney(b.deposit)}`,
      onClick: () => void pay(next),
      loading: busy === next,
    },
  );

  if (payable) {
    return (
      <section aria-label="Оплата" className="grid gap-3">
        <Step
          n={1}
          done={rentDone}
          title={`Аренда и сбор — ${formatMoney(b.total)}`}
          text="Списывается сразу"
          action={
            <Button
              size="sm"
              loading={busy === 'rent'}
              disabled={!!busy}
              onClick={() => pay('rent')}
            >
              Оплатить
            </Button>
          }
        />
        {b.deposit > 0 && (
          <Step
            n={2}
            done={depositDone}
            title={`Залог — ${formatMoney(b.deposit)}`}
            text="Замораживается и вернётся после сделки"
            action={
              <Button
                size="sm"
                variant="secondary"
                loading={busy === 'deposit_hold'}
                disabled={!!busy || !rentDone}
                onClick={() => pay('deposit_hold')}
              >
                <Lock size={14} aria-hidden /> Заморозить
              </Button>
            }
          />
        )}
      </section>
    );
  }

  const deposit = b.payment.deposit && DEPOSIT_TEXT[b.payment.deposit];
  const refunded = b.payment.rent === 'refunded';
  if (!deposit && !refunded) return null;
  return (
    <ul className="grid gap-1 text-sm text-muted">
      {deposit && (
        <li className="flex items-center gap-2">
          <Lock size={14} aria-hidden /> {deposit}
        </li>
      )}
      {refunded && <li>Оплата аренды возвращена по правилам отмены</li>}
    </ul>
  );
}

function Step({
  n,
  done,
  title,
  text,
  action,
}: {
  n: number;
  done: boolean;
  title: string;
  text: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-ctl)] border border-line p-3">
      <span
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold',
          done ? 'border-accent bg-accent text-on-accent' : 'border-line text-muted',
        )}
      >
        {done ? <Check size={14} aria-hidden /> : n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{done ? 'Готово' : text}</p>
      </div>
      {!done && action}
    </div>
  );
}
