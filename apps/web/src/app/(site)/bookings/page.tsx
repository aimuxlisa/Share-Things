'use client';

import { BOOKING_STATUS_META, formatMoney, type BookingStatus } from '@sharethings/shared';
import { CalendarDays } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Avatar, Badge, EmptyState, Skeleton } from '@/components/ui/Display';
import { Select } from '@/components/ui/Select';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { formatRange, type Booking } from '@/features/bookings/types';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

export default function BookingsPage() {
  return <RequireAuth>{() => <Bookings />}</RequireAuth>;
}

type Role = Booking['role'];
const ALL = 'all';

/** Списки броней арендатора и владельца с фильтром по статусу (TASKS 8.6). */
function Bookings() {
  const [role, setRole] = useState<Role>('renter');
  const [status, setStatus] = useState<string>(ALL);
  const [res, setRes] = useState<{ key: string; list: Booking[] } | null>(null);
  const key = `${role}|${status}`;

  useEffect(() => {
    let alive = true;
    api<Booking[]>(`/bookings?role=${role}${status === ALL ? '' : `&status=${status}`}`)
      .then((list) => alive && setRes({ key, list }))
      .catch(() => alive && setRes({ key, list: [] }));
    return () => {
      alive = false;
    };
  }, [role, status, key]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 py-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Брони</h1>
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Роль" className="flex rounded-full border border-line p-1">
          {(
            [
              ['renter', 'Я беру'],
              ['owner', 'Я сдаю'],
            ] as const
          ).map(([r, label]) => (
            <button
              key={r}
              role="tab"
              type="button"
              aria-selected={role === r}
              onClick={() => setRole(r)}
              className={cn(
                'h-9 rounded-full px-4 text-[15px] font-medium',
                role === r ? 'bg-text text-bg' : 'hover:bg-surface-2',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="w-52">
          <Select
            aria-label="Статус"
            value={status}
            onValueChange={setStatus}
            options={[
              { value: ALL, label: 'Все статусы' },
              ...(Object.keys(BOOKING_STATUS_META) as BookingStatus[]).map((s) => ({
                value: s,
                label: BOOKING_STATUS_META[s].label,
              })),
            ]}
          />
        </div>
      </div>

      {res?.key !== key ? (
        <Skeleton className="h-64 w-full" />
      ) : res.list.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={26} aria-hidden />}
          title="Броней нет"
          text={
            role === 'renter'
              ? 'Найдите вещь в каталоге и выберите даты.'
              : 'Запросы на ваши вещи появятся здесь.'
          }
          action={
            <Button asChild>
              <Link href={role === 'renter' ? '/catalog' : '/items/new'}>
                {role === 'renter' ? 'В каталог' : 'Сдать вещь'}
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {res.list.map((b) => {
            const meta = BOOKING_STATUS_META[b.status];
            return (
              <li key={b.id}>
                <Link
                  href={`/bookings/${b.id}`}
                  className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 hover:bg-surface-2"
                >
                  <Avatar name={b.counterpart.name} src={b.counterpart.avatarUrl ?? undefined} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{b.item.title}</p>
                    <p className="truncate text-sm text-muted">
                      № {b.number} · {formatRange(b)} · {b.counterpart.name}
                    </p>
                  </div>
                  <div className="grid shrink-0 justify-items-end gap-1">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <span className="font-mono text-sm">{formatMoney(b.total)}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
