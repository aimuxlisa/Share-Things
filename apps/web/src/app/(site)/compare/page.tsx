'use client';

import { formatMoney, ITEM_CONDITION_LABEL } from '@sharethings/shared';
import { Scale, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { RatingBadge } from '@/components/composite/Metrics';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Display';
import { IconButton } from '@/components/ui/IconButton';
import { useCompare } from '@/features/compare/useCompare';
import type { ItemDetail } from '@/features/items/types';
import { api } from '@/lib/api';
import { CategoryIcon } from '@/lib/categoryIcons';
import { cn } from '@/lib/cn';

type Row = {
  label: string;
  value: (i: ItemDetail) => ReactNode;
  /** Число для выбора лучшего значения в строке. */
  score?: (i: ItemDetail) => number | null;
  best?: 'min' | 'max';
};

const ROWS: Row[] = [
  {
    label: 'Цена за сутки',
    value: (i) => <span className="font-mono">{formatMoney(i.pricePerDay)}</span>,
    score: (i) => i.pricePerDay,
    best: 'min',
  },
  {
    label: 'Цена за час',
    value: (i) =>
      i.pricePerHour ? <span className="font-mono">{formatMoney(i.pricePerHour)}</span> : '—',
  },
  {
    label: 'Залог',
    value: (i) => (
      <span className="font-mono">{i.deposit ? formatMoney(i.deposit) : 'без залога'}</span>
    ),
    score: (i) => i.deposit,
    best: 'min',
  },
  {
    label: 'Скидка от 7 суток',
    value: (i) => (i.weekDiscountPct ? `${i.weekDiscountPct} %` : '—'),
    score: (i) => i.weekDiscountPct,
    best: 'max',
  },
  {
    label: 'Рейтинг',
    value: (i) => <RatingBadge rating={i.ratingAvg} count={i.ratingCount} />,
    score: (i) => (i.ratingCount ? i.ratingAvg : null),
    best: 'max',
  },
  { label: 'Состояние', value: (i) => ITEM_CONDITION_LABEL[i.condition] },
  { label: 'Бронь', value: (i) => (i.instantBook ? 'Мгновенная' : 'С подтверждением') },
  { label: 'Срок', value: (i) => `${i.minDays}–${i.maxDays} суток` },
  { label: 'Район', value: (i) => i.areaLabel },
  {
    label: 'Владелец',
    value: (i) => (
      <Link href={`/u/${i.owner.id}`} className="underline-offset-4 hover:underline">
        {i.owner.name} · {i.owner.dealsCount} сделок
      </Link>
    ),
    score: (i) => i.owner.trustScore,
    best: 'max',
  },
];

/** Сравнение до 3 вещей (TASKS 6.7). Лучшее значение в строке подсвечено. */
export default function ComparePage() {
  const compare = useCompare();
  const ids = compare.list.map((c) => c.id).join(',');
  const [items, setItems] = useState<{ ids: string; list: ItemDetail[] } | null>(null);

  useEffect(() => {
    if (!ids) return;
    let alive = true;
    Promise.all(ids.split(',').map((id) => api<ItemDetail>(`/items/${id}`).catch(() => null))).then(
      (list) => alive && setItems({ ids, list: list.filter((i): i is ItemDetail => !!i) }),
    );
    return () => {
      alive = false;
    };
  }, [ids]);

  if (!ids) {
    return (
      <EmptyState
        className="my-10"
        icon={<Scale size={26} aria-hidden />}
        title="Сравнивать пока нечего"
        text="Нажмите на значок весов на карточках в каталоге — до трёх вещей."
        action={
          <Button asChild>
            <Link href="/catalog">В каталог</Link>
          </Button>
        }
      />
    );
  }
  if (items?.ids !== ids) return <Skeleton className="my-10 h-96 w-full" />;

  const list = items.list;
  const bestIndex = (row: Row) => {
    if (!row.score || list.length < 2) return -1;
    const scores = list.map(row.score);
    const valid = scores.filter((s): s is number => s !== null);
    if (valid.length < 2 || new Set(valid).size === 1) return -1;
    const target = row.best === 'min' ? Math.min(...valid) : Math.max(...valid);
    return scores.indexOf(target);
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Сравнение</h1>
        <Button variant="ghost" size="sm" onClick={compare.clear}>
          Очистить
        </Button>
      </header>
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
        <table className="w-full min-w-[640px] border-collapse text-[15px]">
          <thead>
            <tr>
              <th className="w-44 p-4" />
              {list.map((i) => (
                <th key={i.id} scope="col" className="p-4 text-left align-top">
                  <div className="relative grid gap-3">
                    <div className="grid aspect-[16/10] place-items-center overflow-hidden rounded-[18px] bg-surface-2 text-accent-text">
                      {i.photos[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element -- миниатюра из Cloudinary
                        <img src={i.photos[0].url} alt="" className="size-full object-cover" />
                      ) : (
                        <CategoryIcon
                          name={i.category.icon}
                          size={40}
                          strokeWidth={1.25}
                          aria-hidden
                        />
                      )}
                    </div>
                    <Link
                      href={`/items/${i.id}`}
                      className="font-display leading-snug font-bold hover:underline"
                    >
                      {i.title}
                    </Link>
                    <IconButton
                      label={`Убрать «${i.title}» из сравнения`}
                      variant="secondary"
                      className="absolute top-2 right-2"
                      onClick={() => compare.remove(i.id)}
                    >
                      <X size={16} aria-hidden />
                    </IconButton>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const best = bestIndex(row);
              return (
                <tr key={row.label} className="border-t border-line">
                  <th scope="row" className="p-4 text-left font-normal text-muted">
                    {row.label}
                  </th>
                  {list.map((i, idx) => (
                    <td
                      key={i.id}
                      className={cn(
                        'p-4',
                        idx === best && 'bg-accent-soft font-semibold text-accent-text',
                      )}
                    >
                      {row.value(i)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">Розовым выделено лучшее значение в строке.</p>
    </div>
  );
}
