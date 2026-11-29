'use client';

import { LocateFixed, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Toggles';
import { toast } from '@/components/ui/Toaster';
import { cn } from '@/lib/cn';
import type { Category } from '@/features/items/types';
import type { CatalogFilters } from './params';

const RATINGS = [
  { value: '0', label: 'Любой' },
  { value: '4', label: '4,0 и выше' },
  { value: '4.5', label: '4,5 и выше' },
];
const RADII = [1, 3, 5, 10, 25];

/** Сегодня в формате YYYY-MM-DD для min у полей дат. */
const today = () => new Date().toISOString().slice(0, 10);

/** Фильтры каталога (TASKS 6.3): одна панель для десктопа и шторки на телефоне. */
export function FiltersPanel({
  filters,
  categories,
  onChange,
  onReset,
  className,
}: {
  filters: CatalogFilters;
  categories: Category[];
  onChange: (patch: Partial<CatalogFilters>) => void;
  onReset: () => void;
  className?: string;
}) {
  const [locating, setLocating] = useState(false);

  const locate = () => {
    if (!navigator.geolocation) {
      toast.error('Браузер не умеет определять местоположение');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        // 3 знака ≈ 100 м: точнее для поиска не нужно, а ссылкой делиться безопаснее.
        onChange({
          lat: Number(coords.latitude.toFixed(3)),
          lng: Number(coords.longitude.toFixed(3)),
          radiusKm: filters.radiusKm ?? 5,
          sort: 'distance',
        });
      },
      () => {
        setLocating(false);
        toast.error('Не удалось определить местоположение — разрешите доступ в браузере');
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return (
    <div className={cn('grid content-start gap-5', className)}>
      <div className="grid gap-2">
        <p className="text-sm font-medium">Категория</p>
        <div className="flex flex-wrap gap-2">
          <Chip active={!filters.category} onClick={() => onChange({ category: undefined })}>
            Все
          </Chip>
          {categories.map((c) => (
            <Chip
              key={c.slug}
              active={filters.category === c.slug}
              onClick={() => onChange({ category: c.slug })}
            >
              {c.nameRu}
            </Chip>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Цена от, сум">
          {/* key: после «Сбросить все» поле перерисуется с пустым значением. */}
          <Input
            key={`min-${filters.priceMin}`}
            inputMode="numeric"
            defaultValue={filters.priceMin ?? ''}
            placeholder="0"
            onBlur={(e) => onChange({ priceMin: toNum(e.target.value) })}
          />
        </Field>
        <Field label="до, сум">
          <Input
            key={`max-${filters.priceMax}`}
            inputMode="numeric"
            defaultValue={filters.priceMax ?? ''}
            placeholder="любая"
            onBlur={(e) => onChange({ priceMax: toNum(e.target.value) })}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Свободна с">
          <Input
            type="date"
            min={today()}
            value={filters.from ?? ''}
            onChange={(e) =>
              onChange({
                from: e.target.value || undefined,
                to: filters.to && e.target.value > filters.to ? undefined : filters.to,
              })
            }
          />
        </Field>
        <Field label="по">
          <Input
            type="date"
            min={filters.from ?? today()}
            value={filters.to ?? ''}
            disabled={!filters.from}
            onChange={(e) => onChange({ to: e.target.value || undefined })}
          />
        </Field>
      </div>

      <div className="grid gap-2">
        <p className="text-sm font-medium">Рядом со мной</p>
        {filters.lat === undefined ? (
          <Button variant="secondary" size="sm" loading={locating} onClick={locate}>
            <LocateFixed size={16} aria-hidden /> Определить местоположение
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {RADII.map((r) => (
              <Chip
                key={r}
                active={(filters.radiusKm ?? 5) === r}
                onClick={() => onChange({ radiusKm: r })}
              >
                {r} км
              </Chip>
            ))}
            <button
              type="button"
              onClick={() =>
                onChange({
                  lat: undefined,
                  lng: undefined,
                  radiusKm: undefined,
                  sort: filters.sort === 'distance' ? 'relevance' : filters.sort,
                })
              }
              className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"
            >
              <X size={14} aria-hidden /> Сбросить
            </button>
          </div>
        )}
      </div>

      <Field label="Рейтинг">
        <Select
          value={String(filters.rating ?? 0)}
          onValueChange={(v) => onChange({ rating: Number(v) || undefined })}
          options={RATINGS}
        />
      </Field>

      <Switch
        label="Мгновенная бронь"
        checked={!!filters.instant}
        onCheckedChange={(v) => onChange({ instant: v || undefined })}
      />

      <Button variant="ghost" size="sm" onClick={onReset}>
        Сбросить все фильтры
      </Button>
    </div>
  );
}

function toNum(v: string): number | undefined {
  const n = Number(v.replace(/\D/g, ''));
  return v.trim() && Number.isFinite(n) ? n : undefined;
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-9 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
        active
          ? 'border-text bg-text text-bg'
          : 'border-line bg-surface text-text hover:bg-surface-2',
      )}
    >
      {children}
    </button>
  );
}
