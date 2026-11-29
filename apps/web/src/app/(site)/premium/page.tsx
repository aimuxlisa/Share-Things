'use client';

import { formatMoney, PREMIUM_PLANS, type PremiumPlanId } from '@sharethings/shared';
import { Check, Crown, Minus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Badge, Skeleton } from '@/components/ui/Display';
import { toast } from '@/components/ui/Toaster';
import { useAuth } from '@/features/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';

type Sub = {
  plan: 'free' | 'premium';
  subscription: {
    id: string;
    plan: PremiumPlanId;
    currentPeriodEnd: string;
    autoRenew: boolean;
    canceledAt: string | null;
  } | null;
};

type Limits = { items: number; commission: number; ai: number };
type Plans = { limits: { free: Limits; premium: Limits } };

const FAQ = [
  [
    'Как отменить?',
    'Кнопкой «Отменить продление» на этой странице. Premium работает до конца оплаченного периода, деньги больше не списываются.',
  ],
  [
    'Что будет с объявлениями после окончания?',
    'Ничего не удалится. Если их больше лимита Free, новые добавить не получится, пока не снимете лишние.',
  ],
  [
    'Что даёт «Поднять»?',
    'Объявление сутки стоит выше в поиске. Поднимать можно раз в неделю каждое.',
  ],
  ['Комиссия меняется сразу?', 'Да, для броней, созданных после оплаты.'],
] as const;

export default function PremiumPage() {
  return (
    <Suspense fallback={<Skeleton className="my-10 h-96 w-full" />}>
      <Premium />
    </Suspense>
  );
}

/** Тарифы и подписка Premium (TASKS 16.1, 16.2, 16.6). */
function Premium() {
  const { status } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();
  const [plans, setPlans] = useState<Plans | null>(null);
  const [sub, setSub] = useState<Sub | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api<Plans>('/plans')
      .then(setPlans)
      .catch(() => toast.error('Не удалось загрузить тарифы'));
  }, []);

  // После возврата со страницы оплаты сначала сверяем платёж с провайдером.
  const paid = sp.get('paid') === '1';
  useEffect(() => {
    if (status !== 'authenticated') return;
    const req = paid
      ? api<Sub>('/subscription/sync', { method: 'POST', body: {} })
      : api<Sub>('/subscription/me');
    req
      .then((s) => {
        setSub(s);
        if (!paid) return;
        if (s.plan === 'premium') toast.success('Premium подключён');
        router.replace('/premium');
      })
      .catch(() => undefined);
  }, [status, paid, router]);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Не получилось');
    } finally {
      setBusy(null);
    }
  };

  const buy = (plan: PremiumPlanId) => {
    if (status !== 'authenticated') {
      router.push('/auth?next=/premium');
      return;
    }
    void run(plan, async () => {
      const { confirmationUrl } = await api<{ confirmationUrl: string }>('/subscription', {
        method: 'POST',
        body: { plan },
      });
      window.location.assign(confirmationUrl);
    });
  };

  const toggle = (action: 'cancel' | 'resume') =>
    run(action, async () => {
      setSub(await api<Sub>(`/subscription/${action}`, { method: 'POST', body: {} }));
      toast.success(action === 'cancel' ? 'Продление отключено' : 'Продление включено');
    });

  if (!plans) return <Skeleton className="my-10 h-96 w-full" />;
  const { free, premium } = plans.limits;
  const rows: [string, string | boolean, string | boolean][] = [
    ['Объявлений', String(free.items), String(premium.items)],
    ['Комиссия с аренды', `${free.commission} %`, `${premium.commission} %`],
    ['ИИ-запросов в сутки', String(free.ai), String(premium.ai)],
    ['Поднятие в поиске', false, 'раз в неделю'],
    ['Воронка по вещам', false, true],
    ['Бейдж в профиле', false, true],
  ];
  const s = sub?.subscription;

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)] gap-10 px-4 py-12">
      <header>
        <h1 className="flex items-center gap-3 font-display text-4xl font-extrabold tracking-tight">
          <Crown size={34} aria-hidden className="text-accent-text" /> Premium
        </h1>
        <p className="mt-2 max-w-xl text-muted">
          Для тех, кто сдаёт много: больше объявлений, ниже комиссия, аналитика.
        </p>
      </header>

      {s && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6">
          <div className="min-w-0">
            <Badge tone="accent">Premium активен</Badge>
            <p className="mt-2">
              Тариф «{PREMIUM_PLANS[s.plan].title}», оплачен до{' '}
              {new Date(s.currentPeriodEnd).toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
              .
            </p>
            <p className="text-sm text-muted">
              {s.autoRenew ? 'Продлится автоматически.' : 'Автопродление выключено.'}
            </p>
          </div>
          {s.autoRenew ? (
            <Button variant="ghost" loading={busy === 'cancel'} onClick={() => toggle('cancel')}>
              Отменить продление
            </Button>
          ) : (
            s.canceledAt && (
              <Button
                variant="secondary"
                loading={busy === 'resume'}
                onClick={() => toggle('resume')}
              >
                Включить продление
              </Button>
            )
          )}
        </section>
      )}

      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
        <table className="w-full min-w-[440px]">
          <thead>
            <tr className="text-left">
              <th className="p-4 font-medium text-muted" />
              <th className="p-4 font-semibold">Free</th>
              <th className="p-4 font-semibold text-accent-text">Premium</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b]) => (
              <tr key={label} className="border-t border-line">
                <td className="p-4 text-muted">{label}</td>
                {[a, b].map((v, k) => (
                  <td key={k} className="p-4 font-mono">
                    {v === true ? (
                      <Check size={18} aria-label="есть" className="text-signal" />
                    ) : v === false ? (
                      <Minus size={18} aria-label="нет" className="text-muted" />
                    ) : (
                      v
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!s && (
        <div className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(PREMIUM_PLANS) as PremiumPlanId[]).map((id) => {
            const p = PREMIUM_PLANS[id];
            return (
              <div
                key={id}
                className="grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-6"
              >
                <h2 className="font-display text-xl font-bold">{p.title}</h2>
                <p className="font-mono text-3xl font-semibold">{formatMoney(p.price)}</p>
                <p className="text-sm text-muted">
                  {id === 'premium_year'
                    ? `${formatMoney(Math.round(p.price / 1200) * 100)} в месяц`
                    : 'Можно отменить в любой момент'}
                </p>
                <Button loading={busy === id} disabled={!!busy} onClick={() => buy(id)}>
                  Подключить
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <section className="grid gap-3">
        <h2 className="font-display text-2xl font-bold">Вопросы</h2>
        {FAQ.map(([q, a]) => (
          <details
            key={q}
            className="rounded-[var(--radius-card)] border border-line bg-surface p-4"
          >
            <summary className="cursor-pointer font-semibold">{q}</summary>
            <p className="mt-2 text-muted">{a}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
