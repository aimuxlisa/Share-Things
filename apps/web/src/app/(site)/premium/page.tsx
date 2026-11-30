'use client';

import {
  AI_DAILY_LIMIT,
  COMMISSION_PERCENT,
  formatMoney,
  ITEM_LIMIT,
  PREMIUM_PLANS,
  type PremiumPlanId,
} from '@sharethings/shared';
import { Check, Crown, Minus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type CSSProperties } from 'react';
import { CountUp } from '@/components/motion/CountUp';
import { Reveal } from '@/components/motion/Reveal';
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
  const [sub, setSub] = useState<Sub | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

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

  // Лимиты — те же константы из shared, что отдаёт GET /plans: таблица видна сразу,
  // даже пока бесплатный API на Render просыпается.
  const rows: [string, string | boolean, string | boolean][] = [
    ['Объявлений', String(ITEM_LIMIT.free), String(ITEM_LIMIT.premium)],
    ['Комиссия с аренды', `${COMMISSION_PERCENT.free} %`, `${COMMISSION_PERCENT.premium} %`],
    ['ИИ-запросов в сутки', String(AI_DAILY_LIMIT.free), String(AI_DAILY_LIMIT.premium)],
    ['Поднятие в поиске', false, 'раз в неделю'],
    ['Воронка по вещам', false, true],
    ['Бейдж в профиле', false, true],
  ];
  const s = sub?.subscription;

  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)] gap-10 px-4 py-12">
      <header>
        <h1 className="flex flex-wrap items-center gap-x-4 font-display text-5xl leading-[0.95] font-extrabold tracking-[-0.03em] uppercase sm:text-7xl">
          <span className="premium-crown inline-block text-accent-text">
            <Crown className="size-[0.8em]" aria-hidden />
          </span>
          {['Сдавай', 'больше'].map((w, i) => (
            <span key={w} className="inline-block overflow-hidden pb-[0.06em] align-bottom">
              <span className="premium-word inline-block" style={{ '--i': i } as CSSProperties}>
                {w}
              </span>
            </span>
          ))}
          <span
            className="premium-word inline-block -rotate-2 rounded-[0.16em] bg-accent px-[0.12em] text-on-accent"
            style={{ '--i': 2 } as CSSProperties}
          >
            Premium
          </span>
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
          <Reveal as="tbody">
            {rows.map(([label, a, b]) => (
              <tr key={label} className="border-t border-line">
                <td className="p-4 text-muted">{label}</td>
                {[a, b].map((v, k) => (
                  <td key={k} className="p-4 font-mono">
                    {v === true ? (
                      <Check size={18} aria-label="есть" className="text-signal" />
                    ) : v === false ? (
                      <Minus size={18} aria-label="нет" className="text-muted" />
                    ) : k === 1 && /^\d+$/.test(v) ? (
                      <CountUp value={Number(v)} />
                    ) : (
                      v
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </Reveal>
        </table>
      </div>

      {!s && (
        <Reveal className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(PREMIUM_PLANS) as PremiumPlanId[]).map((id) => {
            const p = PREMIUM_PLANS[id];
            return (
              <div
                key={id}
                className="relative grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-6 transition-[transform,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-1.5 hover:border-accent"
              >
                {id === 'premium_year' && (
                  <span className="absolute -top-3 right-5 rotate-3 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-on-accent">
                    выгоднее
                  </span>
                )}
                <h2 className="font-display text-xl font-bold">{p.title}</h2>
                <p className="font-mono text-3xl font-semibold">{formatMoney(p.price)}</p>
                <p className="text-sm text-muted">
                  {id === 'premium_year'
                    ? `${formatMoney(Math.round(p.price / 1200) * 100)} в месяц`
                    : 'Можно отменить в любой момент'}
                </p>
                <span data-magnetic className="grid">
                  <Button loading={busy === id} disabled={!!busy} onClick={() => buy(id)}>
                    Подключить
                  </Button>
                </span>
              </div>
            );
          })}
        </Reveal>
      )}

      <Reveal as="section" className="grid gap-3">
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
      </Reveal>
    </div>
  );
}
