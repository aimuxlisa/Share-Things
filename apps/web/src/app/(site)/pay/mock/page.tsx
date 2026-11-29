'use client';

import { formatMoney } from '@sharethings/shared';
import { CreditCard } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Display';
import { toast } from '@/components/ui/Toaster';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { api, ApiError } from '@/lib/api';

export default function MockPayPage() {
  return (
    <RequireAuth>
      {() => (
        <Suspense fallback={<Skeleton className="my-10 h-72 w-full" />}>
          <MockPay />
        </Suspense>
      )}
    </RequireAuth>
  );
}

/** Тестовая оплата без ЮKassa (PAYMENT_PROVIDER=mock). Деньги не списываются. */
function MockPay() {
  const sp = useSearchParams();
  const id = sp.get('id') ?? '';
  const amount = Number(sp.get('amount') ?? 0);
  const back = sp.get('return') ?? '/bookings';
  const [busy, setBusy] = useState<string | null>(null);

  const finish = async (result: 'succeed' | 'fail') => {
    setBusy(result);
    try {
      await api(`/payments/mock/${id}/${result}`, { method: 'POST' });
      // Только свой сайт: адрес возврата приходит из адресной строки.
      const url = new URL(back, window.location.origin);
      window.location.assign(url.origin === window.location.origin ? url.href : '/bookings');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Платёж не найден');
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-md gap-5 py-16 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent-soft text-accent-text">
        <CreditCard size={26} aria-hidden />
      </span>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Тестовая оплата</h1>
      <p className="font-mono text-3xl font-semibold">{formatMoney(amount)}</p>
      <p className="text-muted">
        Платёжный шлюз в режиме Mock: деньги не списываются. С ключами ЮKassa здесь будет её
        страница оплаты.
      </p>
      <Button
        size="lg"
        loading={busy === 'succeed'}
        disabled={!!busy}
        onClick={() => finish('succeed')}
      >
        Оплатить
      </Button>
      <Button variant="ghost" disabled={!!busy} onClick={() => finish('fail')}>
        Отказаться от оплаты
      </Button>
    </div>
  );
}
