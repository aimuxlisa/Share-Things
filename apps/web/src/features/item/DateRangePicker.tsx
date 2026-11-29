'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

export type DayRange = { start: string; end: string };

const DAY = 86_400_000;
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const monthFmt = new Intl.DateTimeFormat('ru-RU', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dayFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' });

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const parse = (d: string) => Date.parse(`${d}T00:00:00Z`);
const todayUtc = () => {
  const n = new Date();
  return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
};
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const monthKey = (t: number) => iso(t).slice(0, 7);

/**
 * Выбор дат аренды (TASKS 7.3): первый клик — день выдачи, второй — день возврата.
 * Занятые дни берутся из GET /items/:id/availability; через занятый день диапазон не строится.
 */
export function DateRangePicker({
  itemId,
  value,
  onChange,
}: {
  itemId: string;
  value: DayRange | null;
  onChange: (r: DayRange | null) => void;
}) {
  const today = todayUtc();
  const [month, setMonth] = useState(() => {
    const t = new Date(value ? parse(value.start) : today);
    return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1);
  });
  const [anchor, setAnchor] = useState<number | null>(null);
  const [busy, setBusy] = useState<Record<string, string[]>>({});
  const key = monthKey(month);

  useEffect(() => {
    if (busy[key]) return;
    let alive = true;
    api<{ busy: string[] }>(`/items/${itemId}/availability?month=${key}`)
      .then((d) => alive && setBusy((b) => ({ ...b, [key]: d.busy })))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [itemId, key, busy]);

  const busySet = useMemo(() => new Set(Object.values(busy).flat()), [busy]);
  const days = useMemo(() => {
    const first = new Date(month);
    const offset = (first.getUTCDay() + 6) % 7;
    const count = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    return [
      ...Array<null>(offset).fill(null),
      ...Array.from({ length: count }, (_, i) => month + i * DAY),
    ];
  }, [month]);

  const start = value ? parse(value.start) : null;
  const end = value ? parse(value.end) : null;

  const click = (day: number) => {
    if (anchor === null) {
      setAnchor(day);
      onChange(null);
      return;
    }
    const [a, b] = anchor <= day ? [anchor, day] : [day, anchor];
    // Возврат в тот же день = одни сутки.
    const last = a === b ? a + DAY : b;
    for (let t = a; t < last; t += DAY) {
      if (busySet.has(iso(t))) {
        setAnchor(day);
        onChange(null);
        return;
      }
    }
    onChange({ start: iso(a), end: iso(last) });
    setAnchor(null);
  };

  const shift = (n: number) => {
    const d = new Date(month);
    setMonth(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  };

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <IconButton
          label="Предыдущий месяц"
          onClick={() => shift(-1)}
          disabled={
            month <= Date.UTC(new Date(today).getUTCFullYear(), new Date(today).getUTCMonth(), 1)
          }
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
      <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label="Выбор дат">
        {WEEKDAYS.map((w) => (
          <span key={w} role="columnheader" className="py-1 text-xs font-medium text-muted">
            {w}
          </span>
        ))}
        {days.map((day, i) => {
          if (day === null) return <span key={`e${i}`} />;
          const past = day < today;
          const taken = busySet.has(iso(day));
          const inRange = start !== null && end !== null && day >= start && day < end;
          // Края: день выдачи и день возврата.
          const edge = day === start || day === end || day === anchor;
          return (
            <button
              key={day}
              type="button"
              disabled={past || taken}
              onClick={() => click(day)}
              aria-pressed={inRange || day === anchor}
              aria-label={`${dayFmt.format(day)}${taken ? ', занято' : ''}`}
              className={cn(
                'aspect-square rounded-[10px] font-mono text-sm transition-colors',
                (past || taken) && 'cursor-not-allowed text-muted opacity-40',
                taken && 'line-through',
                !past && !taken && !inRange && !edge && 'hover:bg-surface-2',
                inRange && 'bg-accent-soft text-accent-text',
                edge && 'bg-accent font-semibold text-on-accent',
              )}
            >
              {new Date(day).getUTCDate()}
            </button>
          );
        })}
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {anchor !== null
          ? 'Выберите день возврата'
          : value
            ? `${dayFmt.format(start!)} — ${dayFmt.format(end!)}`
            : 'Выберите день, когда заберёте вещь'}
      </p>
    </div>
  );
}
