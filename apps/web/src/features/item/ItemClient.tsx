'use client';

import { REPORT_REASONS, type ReportInput } from '@sharethings/shared';
import { Flag, Share2, Star } from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogClose } from '@/components/ui/Dialog';
import { Avatar, Skeleton } from '@/components/ui/Display';
import { Field } from '@/components/ui/Field';
import { Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { toast } from '@/components/ui/Toaster';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRecent, type RecentEntry } from '@/features/recent/useRecent';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';

export const AreaMap = dynamic(() => import('./AreaMap'), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

/** Просмотр и «Недавно смотрели» (TASKS 6.8, 7.11): один раз при открытии карточки. */
export function ViewTracker({ entry }: { entry: RecentEntry }) {
  const { push } = useRecent();
  useEffect(() => {
    push(entry);
    void api(`/items/${entry.id}/view`, { method: 'POST' }).catch(() => undefined);
    // Только при смене вещи, не при каждом рендере.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);
  return null;
}

/** «Поделиться» (TASKS 7.9): системное меню телефона или копирование ссылки и Telegram. */
export function ShareButton({ title }: { title: string }) {
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator
        .share({ title, text: `${title} — аренда на ShareThings`, url })
        .catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => undefined);
    toast.success('Ссылка скопирована', {
      action: {
        label: 'В Telegram',
        onClick: () =>
          window.open(
            `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
            '_blank',
            'noopener',
          ),
      },
    });
  };
  return (
    <Button variant="secondary" size="sm" onClick={share}>
      <Share2 size={16} aria-hidden /> Поделиться
    </Button>
  );
}

/** Жалоба на объявление (TASKS 7.11). */
/** Жалоба на объявление, пользователя или сообщение (TASKS 7.11, 11.6). */
export function ReportButton({
  targetId,
  targetType = 'item',
  compact = false,
}: {
  targetId: string;
  targetType?: ReportInput['targetType'];
  /** Только иконка — для сообщений в чате. */
  compact?: boolean;
}) {
  const { status } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [reason, setReason] = useState<ReportInput['reason']>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const trigger = (
    <Button variant="ghost" size="sm" className="text-muted">
      <Flag size={15} aria-hidden />
      <span className={compact ? 'sr-only' : undefined}>Пожаловаться</span>
    </Button>
  );
  if (status !== 'authenticated') {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="text-muted"
        onClick={() => router.push(`/auth?next=${encodeURIComponent(path)}`)}
      >
        <Flag size={15} aria-hidden /> Пожаловаться
      </Button>
    );
  }

  const send = async () => {
    setBusy(true);
    try {
      await api('/reports', {
        method: 'POST',
        body: { targetType, targetId, reason, details: details || undefined },
      });
      toast.success('Спасибо — модератор проверит жалобу');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Не удалось отправить');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog trigger={trigger} title="Пожаловаться на объявление">
      <div className="grid gap-4">
        <Field label="Причина">
          <Select
            value={reason}
            onValueChange={(v) => setReason(v as ReportInput['reason'])}
            options={REPORT_REASONS.map((r) => ({ value: r, label: r }))}
          />
        </Field>
        <Field label="Подробности" hint="Необязательно">
          <Textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} />
        </Field>
        <div className="flex justify-end">
          <DialogClose asChild>
            <Button loading={busy} onClick={send}>
              Отправить
            </Button>
          </DialogClose>
        </div>
      </div>
    </Dialog>
  );
}

type Review = {
  id: string;
  rating: number;
  text: string | null;
  author: { id: string; name: string; avatarUrl: string | null };
  publishedAt: string;
};
type ReviewsPage = {
  distribution: Record<string, number>;
  nextCursor: string | null;
  reviews: Review[];
};

/** Отзывы о вещи с фильтром по звёздам (TASKS 7.6). */
export function ReviewsSection({ itemId, total }: { itemId: string; total: number }) {
  const [filter, setFilter] = useState<number | null>(null);
  const [page, setPage] = useState<{ key: string; data: ReviewsPage } | null>(null);
  const key = `${itemId}|${filter ?? ''}`;

  useEffect(() => {
    let alive = true;
    api<ReviewsPage>(`/items/${itemId}/reviews${filter ? `?rating=${filter}` : ''}`)
      .then((data) => alive && setPage({ key, data }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [itemId, filter, key]);

  const more = async () => {
    if (!page?.data.nextCursor) return;
    const next = await api<ReviewsPage>(
      `/items/${itemId}/reviews?cursor=${page.data.nextCursor}${filter ? `&rating=${filter}` : ''}`,
    );
    setPage((p) =>
      p ? { key: p.key, data: { ...next, reviews: [...p.data.reviews, ...next.reviews] } } : p,
    );
  };

  if (total === 0) {
    return <p className="text-muted">Отзывов пока нет — станьте первым, кто возьмёт эту вещь.</p>;
  }
  const dist = page?.data.distribution;

  return (
    <div className="grid gap-4">
      {dist && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Фильтр по оценке">
          <FilterChip active={filter === null} onClick={() => setFilter(null)}>
            Все · {total}
          </FilterChip>
          {[5, 4, 3, 2, 1]
            .filter((s) => (dist[s] ?? 0) > 0)
            .map((s) => (
              <FilterChip key={s} active={filter === s} onClick={() => setFilter(s)}>
                <Star size={13} className="fill-current" aria-hidden /> {s} · {dist[s]}
              </FilterChip>
            ))}
        </div>
      )}
      {page?.key !== key ? (
        <Skeleton className="h-32 w-full" />
      ) : (
        <ul className="grid gap-3">
          {page.data.reviews.map((r) => (
            <li key={r.id} className="rounded-[var(--radius-ctl)] border border-line p-4">
              <div className="flex items-center gap-3">
                <Avatar name={r.author.name} src={r.author.avatarUrl ?? undefined} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.author.name}</p>
                  <p className="text-sm text-muted">
                    {new Date(r.publishedAt).toLocaleDateString('ru-RU', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <span className="flex gap-0.5" role="img" aria-label={`Оценка ${r.rating} из 5`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star
                      key={i}
                      size={14}
                      aria-hidden
                      className={i < r.rating ? 'fill-accent text-accent' : 'text-line'}
                    />
                  ))}
                </span>
              </div>
              {r.text && <p className="mt-3 wrap-anywhere">{r.text}</p>}
            </li>
          ))}
        </ul>
      )}
      {page?.data.nextCursor && (
        <Button variant="secondary" size="sm" onClick={more} className="justify-self-start">
          Показать ещё
        </Button>
      )}
    </div>
  );
}

function FilterChip({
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
        'inline-flex h-8 items-center gap-1 rounded-full border px-3 text-sm font-medium',
        active ? 'border-text bg-text text-bg' : 'border-line bg-surface hover:bg-surface-2',
      )}
    >
      {children}
    </button>
  );
}
