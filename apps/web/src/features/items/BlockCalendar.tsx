'use client';

import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import { IconButton } from '@/components/ui/IconButton';

export type Block = { start: string; end: string; note?: string };

const DAY = 86_400_000;
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const monthFmt = new Intl.DateTimeFormat('ru-RU', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dayFmt = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

// «декабрь 2026 г.» → «Декабрь 2026 г.» (CSS capitalize подняла бы и «г.»).
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Дни в UTC, как считает сервер (busyDays в packages/shared). */
const utcDay = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const todayUtc = () => {
  const n = new Date();
  return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
};

/**
 * Календарь закрытых дат (TASKS 5.6): клик по первому и последнему дню закрывает период,
 * клик по закрытому дню снимает его блокировку.
 */
export function BlockCalendar({
  value,
  onChange,
}: {
  value: Block[];
  onChange: (b: Block[]) => void;
}) {
  const [month, setMonth] = useState(() => {
    const t = new Date(todayUtc());
    return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1);
  });
  const [anchor, setAnchor] = useState<number | null>(null);
  const today = todayUtc();

  const ranges = useMemo(
    () => value.map((b) => ({ start: utcDay(new Date(b.start)), end: utcDay(new Date(b.end)) })),
    [value],
  );
  const blockIndexAt = (day: number) => ranges.findIndex((r) => day >= r.start && day < r.end);

  const days = useMemo(() => {
    const first = new Date(month);
    const offset = (first.getUTCDay() + 6) % 7; // понедельник — первый день
    const count = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    return [
      ...Array<null>(offset).fill(null),
      ...Array.from({ length: count }, (_, i) => month + i * DAY),
    ];
  }, [month]);

  const click = (day: number) => {
    const idx = blockIndexAt(day);
    if (idx >= 0) {
      onChange(value.filter((_, i) => i !== idx));
      return;
    }
    if (anchor === null) {
      setAnchor(day);
      return;
    }
    const start = Math.min(anchor, day);
    const end = Math.max(anchor, day) + DAY;
    // Новый период поглощает пересекающиеся старые.
    const kept = value.filter((_, i) => !(ranges[i]!.start < end && start < ranges[i]!.end));
    onChange(
      [...kept, { start: new Date(start).toISOString(), end: new Date(end).toISOString() }].sort(
        (a, b) => a.start.localeCompare(b.start),
      ),
    );
    setAnchor(null);
  };

  const shift = (n: number) => {
    const d = new Date(month);
    setMonth(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  };

  return (
    <div className="grid gap-4">
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <IconButton
            label="Предыдущий месяц"
            onClick={() => shift(-1)}
            disabled={month <= today - 31 * DAY}
          >
            <ChevronLeft size={18} aria-hidden />
          </IconButton>
          <p className="font-display font-bold" aria-live="polite">
            {capitalize(monthFmt.format(month))}
          </p>
          <IconButton label="Следующий месяц" onClick={() => shift(1)}>
            <ChevronRight size={18} aria-hidden />
          </IconButton>
        </div>
        <div
          className="grid grid-cols-7 gap-1 text-center"
          role="grid"
          aria-label="Календарь доступности"
        >
          {WEEKDAYS.map((w) => (
            <span key={w} className="py-1 text-xs font-medium text-muted" role="columnheader">
              {w}
            </span>
          ))}
          {days.map((day, i) => {
            if (day === null) return <span key={`e${i}`} />;
            const past = day < today;
            const blocked = blockIndexAt(day) >= 0;
            const isAnchor = anchor === day;
            return (
              <button
                key={day}
                type="button"
                disabled={past}
                onClick={() => click(day)}
                aria-pressed={blocked}
                aria-label={`${dayFmt.format(day)}${blocked ? ', закрыто' : ''}`}
                className={cn(
                  'aspect-square rounded-[10px] font-mono text-sm transition-colors',
                  past && 'cursor-not-allowed text-muted opacity-40',
                  !past && !blocked && 'hover:bg-surface-2',
                  blocked && 'bg-accent-soft text-accent-text line-through',
                  isAnchor && 'bg-accent text-on-accent no-underline',
                )}
              >
                {new Date(day).getUTCDate()}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-muted" aria-live="polite">
          {anchor === null
            ? 'Выберите первый день периода, когда вещь недоступна.'
            : 'Теперь выберите последний день периода.'}
        </p>
      </div>

      {value.length > 0 && (
        <ul className="grid gap-2">
          {value.map((b, i) => (
            <li
              key={b.start}
              className="flex items-center justify-between gap-3 rounded-[var(--radius-ctl)] border border-line px-4 py-2"
            >
              <span className="font-mono text-sm">
                {dayFmt.format(new Date(b.start))} —{' '}
                {dayFmt.format(new Date(b.end).getTime() - DAY)}
              </span>
              <IconButton
                label="Открыть эти даты"
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <X size={16} aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
