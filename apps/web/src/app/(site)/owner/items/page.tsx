'use client';

import { formatMoney } from '@sharethings/shared';
import { ArrowUp, Copy, Eye, EyeOff, PackagePlus, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Badge, EmptyState, Skeleton } from '@/components/ui/Display';
import { toast } from '@/components/ui/Toaster';
import { RequireAuth } from '@/features/auth/RequireAuth';
import type { MyItem } from '@/features/items/types';
import { api, ApiError } from '@/lib/api';
import { categoryIcon } from '@/lib/categoryIcons';

type Mine = { limit: number; plan: 'free' | 'premium'; items: MyItem[] };

const STATUS: Record<
  MyItem['status'],
  { label: string; tone: 'signal' | 'neutral' | 'accent' | 'danger' }
> = {
  active: { label: 'Опубликовано', tone: 'signal' },
  paused: { label: 'Снято', tone: 'neutral' },
  draft: { label: 'Черновик', tone: 'accent' },
  blocked: { label: 'Заблокировано', tone: 'danger' },
};

export default function OwnerItemsPage() {
  return <RequireAuth>{() => <OwnerItems />}</RequireAuth>;
}

/** Мои объявления (TASKS 5.1, 5.7). Полный кабинет владельца — этап 15. */
function OwnerItems() {
  const [data, setData] = useState<Mine | null>(null);
  const load = useCallback(() => api<Mine>('/items/mine').then(setData), []);
  useEffect(() => {
    load().catch(() => toast.error('Не удалось загрузить объявления'));
  }, [load]);

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Не получилось');
    }
  };

  if (!data) return <Skeleton className="my-10 h-96 w-full" />;
  const full = data.items.filter((i) => i.status !== 'blocked').length >= data.limit;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Мои объявления</h1>
          <p className="mt-2 text-muted">
            {data.items.length} из {data.limit} на тарифе{' '}
            {data.plan === 'free' ? 'Free' : 'Premium'}
          </p>
        </div>
        {full ? (
          <Button asChild variant="secondary">
            <Link href="/premium">Нужно больше — Premium</Link>
          </Button>
        ) : (
          <Button asChild>
            <Link href="/items/new">
              <PackagePlus size={18} aria-hidden /> Сдать вещь
            </Link>
          </Button>
        )}
      </header>

      {data.items.length === 0 ? (
        <EmptyState
          icon={<PackagePlus size={26} aria-hidden />}
          title="Пока ничего не сдаёте"
          text="Дрель, палатка или проектор простаивают? Опубликуйте за 3 минуты."
          action={
            <Button asChild>
              <Link href="/items/new">Сдать первую вещь</Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {data.items.map((i) => {
            const Icon = categoryIcon(i.categoryIcon);
            const s = STATUS[i.status];
            return (
              <li
                key={i.id}
                className="flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-3 pr-5"
              >
                <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-[18px] bg-surface-2 text-accent-text">
                  {i.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- миниатюра из Cloudinary
                    <img src={i.photoUrl} alt="" className="size-full object-cover" />
                  ) : (
                    <Icon size={32} strokeWidth={1.25} aria-hidden />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    {i.boostedUntil && new Date(i.boostedUntil) > new Date() && (
                      <Badge tone="accent">Поднято</Badge>
                    )}
                    {i.activeBookings > 0 && (
                      <Badge tone="accent">Активных броней: {i.activeBookings}</Badge>
                    )}
                  </p>
                  <h2 className="mt-1 truncate font-semibold">{i.title}</h2>
                  <p className="text-sm text-muted">
                    <span className="font-mono">{formatMoney(i.pricePerDay)}</span> / сутки ·{' '}
                    {i.area}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.plan === 'premium' && i.status === 'active' && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        act(
                          () => api(`/items/${i.id}/boost`, { method: 'POST', body: {} }),
                          'Объявление поднято на сутки',
                        )
                      }
                    >
                      <ArrowUp size={15} aria-hidden /> Поднять
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      act(
                        () => api(`/cabinet/items/${i.id}/duplicate`, { method: 'POST', body: {} }),
                        'Копия создана черновиком',
                      )
                    }
                  >
                    <Copy size={15} aria-hidden /> Дублировать
                  </Button>
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/items/${i.id}/edit`}>
                      <Pencil size={15} aria-hidden /> Изменить
                    </Link>
                  </Button>
                  {i.status === 'active' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        act(
                          () =>
                            api(`/items/${i.id}`, { method: 'PATCH', body: { status: 'paused' } }),
                          'Снято с публикации',
                        )
                      }
                    >
                      <EyeOff size={15} aria-hidden /> Снять
                    </Button>
                  ) : (
                    i.status !== 'blocked' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          act(
                            () =>
                              api(`/items/${i.id}`, {
                                method: 'PATCH',
                                body: { status: 'active' },
                              }),
                            'Опубликовано',
                          )
                        }
                      >
                        <Eye size={15} aria-hidden /> Опубликовать
                      </Button>
                    )
                  )}
                  <Dialog
                    trigger={
                      <Button variant="ghost" size="sm" className="text-danger">
                        <Trash2 size={15} aria-hidden /> Удалить
                      </Button>
                    }
                    title="Удалить объявление?"
                    description={`«${i.title}» исчезнет навсегда. Если по вещи были брони, её можно только снять с публикации.`}
                  >
                    <div className="flex justify-end">
                      <Button
                        variant="danger"
                        onClick={() =>
                          act(() => api(`/items/${i.id}`, { method: 'DELETE' }), 'Удалено')
                        }
                      >
                        Удалить
                      </Button>
                    </div>
                  </Dialog>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
