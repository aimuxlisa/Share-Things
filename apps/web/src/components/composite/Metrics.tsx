import { clampTrust, trustLevel } from '@sharethings/shared';
import { Star, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const numberRu = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

/* ---------- KpiCard ---------- */

export function KpiCard({
  label,
  value,
  delta,
  hint,
  icon,
  className,
}: {
  label: string;
  value: string;
  /** Изменение в процентах к прошлому периоду. */
  delta?: number;
  hint?: string;
  icon?: ReactNode;
  className?: string;
}) {
  const up = delta !== undefined && delta >= 0;
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-sm text-muted">{label}</p>
        {icon && <span className="shrink-0 text-muted">{icon}</span>}
      </div>
      <div className="min-w-0">
        <p className="truncate font-mono text-[clamp(1.5rem,3vw,2rem)] leading-none font-semibold tracking-tight">
          {value}
        </p>
        {(delta !== undefined || hint) && (
          <p className="mt-2 flex items-center gap-1.5 text-sm">
            {delta !== undefined && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 font-medium',
                  up ? 'text-signal' : 'text-danger',
                )}
              >
                {up ? <TrendingUp size={16} aria-hidden /> : <TrendingDown size={16} aria-hidden />}
                {up ? '+' : '−'}
                {numberRu.format(Math.abs(delta))}%
              </span>
            )}
            {hint && <span className="truncate text-muted">{hint}</span>}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------- RatingBadge ---------- */

export function RatingBadge({
  rating,
  count,
  className,
}: {
  rating: number;
  count: number;
  className?: string;
}) {
  if (count <= 0) {
    return <span className={cn('text-sm text-muted', className)}>Нет отзывов</span>;
  }
  const r = Math.min(5, Math.max(0, rating));
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-sm whitespace-nowrap', className)}
      aria-label={`Рейтинг ${numberRu.format(r)} из 5, ${count} отзывов`}
    >
      <Star size={15} className="fill-accent text-accent" aria-hidden />
      <span className="font-semibold">{r.toFixed(1).replace('.', ',')}</span>
      <span className="text-muted">· {count.toLocaleString('ru-RU')}</span>
    </span>
  );
}

/* ---------- TrustMeter ---------- */

/** Шкала доверия 0–100 из 10 сегментов с уровнем (SPEC § 4.4). */
export function TrustMeter({ score, className }: { score: number; className?: string }) {
  const s = clampTrust(score);
  const level = trustLevel(s);
  const filled = Math.round(s / 10);
  return (
    <div className={cn('grid gap-2', className)}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{level.label}</span>
        <span className="font-mono text-muted">{s}/100</span>
      </div>
      <div
        role="meter"
        aria-label="Уровень доверия"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={s}
        aria-valuetext={`${s} из 100, ${level.label}`}
        className="grid grid-cols-10 gap-1"
      >
        {Array.from({ length: 10 }, (_, i) => (
          <span
            key={i}
            className={cn('h-2 rounded-full', i < filled ? 'bg-accent' : 'bg-surface-2')}
          />
        ))}
      </div>
    </div>
  );
}
