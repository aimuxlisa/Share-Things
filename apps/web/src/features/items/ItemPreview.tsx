'use client';

import { calculatePrice, DEFAULT_DEPOSIT_PERCENT, formatMoney } from '@sharethings/shared';
import { ItemCard } from '@/components/composite/ItemCard';
import { categoryIcon } from '@/lib/categoryIcons';
import type { Category, ItemFormInput } from './types';

const DAY = 86_400_000;

/** Живой предпросмотр карточки и примеры дохода владельца (TASKS 5.3). */
export function ItemPreview({
  values,
  categories,
}: {
  values: Partial<ItemFormInput>;
  categories: Category[];
}) {
  const category = categories.find((c) => c.id === values.categoryId);
  const pricePerDay = values.pricePerDay ?? 0;
  const deposit =
    values.deposit ?? Math.round(((values.estimatedValue ?? 0) * DEFAULT_DEPOSIT_PERCENT) / 100);

  const examples =
    pricePerDay > 0
      ? ([1, 7, 30] as const).map((days) => {
          const start = new Date('2026-01-01T10:00:00Z');
          const p = calculatePrice(
            {
              pricePerDay,
              pricePerHour: values.pricePerHour ?? null,
              weekDiscountPct: values.weekDiscountPct ?? 0,
              monthDiscountPct: values.monthDiscountPct ?? 0,
              deposit: values.deposit ?? null,
              estimatedValue: values.estimatedValue ?? 0,
            },
            { start, end: new Date(start.getTime() + days * DAY) },
          );
          return { days, owner: p.rent, renter: p.total };
        })
      : [];

  return (
    <div className="grid gap-4">
      <p className="text-sm font-semibold text-muted">Так увидят арендаторы</p>
      {/* inert: в предпросмотре карточка не кликается. */}
      <div inert>
        <ItemCard
          item={{
            id: 'preview',
            title: values.title?.trim() || 'Название вещи',
            area: values.areaLabel?.trim() || 'Район',
            pricePerDay,
            deposit,
            rating: 0,
            reviews: 0,
            photoUrl: values.photos?.[0]?.url,
            icon: categoryIcon(category?.icon),
            instantBook: values.instantBook,
          }}
        />
      </div>

      {examples.length > 0 && (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <p className="font-semibold">Сколько вы получите</p>
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="pb-2 font-normal">Срок</th>
                <th className="pb-2 text-right font-normal">Вам</th>
                <th className="pb-2 text-right font-normal">Арендатор платит</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {examples.map((e) => (
                <tr key={e.days} className="border-t border-line">
                  <td className="py-2 font-sans">{e.days === 1 ? '1 сутки' : `${e.days} суток`}</td>
                  <td className="py-2 text-right font-semibold">{formatMoney(e.owner)}</td>
                  <td className="py-2 text-right text-muted">{formatMoney(e.renter)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted">
            Сервисный сбор 10 % платит арендатор. Залог {formatMoney(deposit)} замораживается на его
            карте и возвращается после сделки.
          </p>
        </div>
      )}
    </div>
  );
}
