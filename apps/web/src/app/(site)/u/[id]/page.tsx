import { API_PREFIX, trustLevel } from '@sharethings/shared';
import { BadgeCheck, CalendarDays, Crown, MapPin, Package, Star, Timer } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ItemCard } from '@/components/composite/ItemCard';
import { KpiCard, RatingBadge, TrustMeter } from '@/components/composite/Metrics';
import { Avatar, Badge, EmptyState } from '@/components/ui/Display';
import { ReportButton } from '@/features/item/ItemClient';

/** Ответ GET /users/:id (apps/api/src/modules/users/router.ts). */
type PublicProfile = {
  id: string;
  name: string;
  avatarUrl: string | null;
  city: string | null;
  bio: string | null;
  ratingAvg: number;
  ratingCount: number;
  dealsCount: number;
  trustScore: number;
  responseMinutesMedian: number | null;
  verified: ('email' | 'telegram' | 'phone')[];
  badges: { slug: string; title: string; icon: string }[];
  isPremium: boolean;
  createdAt: string;
  items: {
    id: string;
    title: string;
    area: string;
    pricePerDay: number;
    deposit: number;
    rating: number;
    reviews: number;
    categoryIcon: string;
    instantBook: boolean;
  }[];
  reviews: {
    id: string;
    rating: number;
    text: string | null;
    role: 'renter' | 'owner';
    author: { id: string; name: string; avatarUrl: string | null };
    publishedAt: string;
  }[];
};

// Серверный рендер ходит в API напрямую, минуя прокси сайта.
const API = process.env.API_URL ?? 'http://localhost:4000';

async function getProfile(id: string): Promise<PublicProfile | null> {
  const res = await fetch(`${API}${API_PREFIX}/users/${encodeURIComponent(id)}`, {
    next: { revalidate: 60 },
  }).catch(() => null);
  if (!res || res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status}`);
  return ((await res.json()) as { data: PublicProfile }).data;
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProfile((await params).id);
  return p ? { title: p.name, description: p.bio ?? `Вещи ${p.name} в аренду на ShareThings` } : {};
}

const VERIFIED_LABEL = { email: 'Email', telegram: 'Telegram', phone: 'Телефон' } as const;
// «с января 2026 г.»: месяц нужен в родительном падеже, он есть только в формате с днём.
const sinceRu = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(iso))
    .replace(/^\d+\s/, '');

export default async function ProfilePage({ params }: Props) {
  const p = await getProfile((await params).id);
  if (!p) notFound();

  const level = trustLevel(p.trustScore);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 py-10">
      <header className="grid grid-cols-[minmax(0,1fr)] gap-6 rounded-[var(--radius-card)] border border-line bg-surface p-6 sm:p-8 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,280px)] md:items-center">
        <Avatar
          name={p.name}
          src={p.avatarUrl ?? undefined}
          size="lg"
          className="size-24 text-3xl"
        />
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold tracking-tight wrap-anywhere">{p.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
            {p.city && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={16} aria-hidden /> {p.city}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={16} aria-hidden /> на ShareThings с {sinceRu(p.createdAt)}
            </span>
          </p>
          {p.bio && <p className="mt-3 max-w-xl wrap-anywhere">{p.bio}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {p.verified.map((v) => (
              <Badge key={v} tone="signal">
                <BadgeCheck size={14} aria-hidden /> {VERIFIED_LABEL[v]}
              </Badge>
            ))}
            {p.isPremium && (
              <Badge tone="accent">
                <Crown size={14} aria-hidden /> Premium
              </Badge>
            )}
            {p.badges.map((b) => (
              <Badge key={b.slug} tone="accent">
                {b.title}
              </Badge>
            ))}
          </div>
        </div>
        <div className="rounded-[var(--radius-ctl)] bg-surface-2 p-4">
          <TrustMeter score={p.trustScore} />
          <p className="mt-2 text-sm text-muted">
            {level.id === 'newcomer'
              ? 'Пока мало сделок для оценки'
              : 'Рассчитано по отзывам, сделкам и возвратам'}
          </p>
        </div>
        <div className="flex justify-end lg:col-span-full">
          <ReportButton targetId={p.id} targetType="user" />
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard
          label="Сделок"
          value={String(p.dealsCount)}
          icon={<Package size={18} aria-hidden />}
        />
        <KpiCard
          label="Рейтинг"
          value={p.ratingCount ? p.ratingAvg.toFixed(1).replace('.', ',') : '—'}
          hint={p.ratingCount ? `${p.ratingCount} отзывов` : 'нет отзывов'}
          icon={<Star size={18} aria-hidden />}
        />
        <KpiCard
          label="Отвечает"
          value={
            p.responseMinutesMedian == null
              ? '—'
              : p.responseMinutesMedian < 60
                ? `${p.responseMinutesMedian} мин`
                : `${Math.round(p.responseMinutesMedian / 60)} ч`
          }
          hint="в среднем"
          icon={<Timer size={18} aria-hidden />}
        />
      </div>

      <section aria-labelledby="items" className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <h2 id="items" className="font-display text-2xl font-bold">
          Вещи в аренду · {p.items.length}
        </h2>
        {p.items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {p.items.map((i) => (
              <ItemCard key={i.id} item={i} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Package size={26} aria-hidden />} title="Пока нет вещей" />
        )}
      </section>

      <section aria-labelledby="reviews" className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <h2 id="reviews" className="font-display text-2xl font-bold">
          Отзывы · {p.ratingCount}
        </h2>
        {p.reviews.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {p.reviews.map((r) => (
              <li
                key={r.id}
                className="rounded-[var(--radius-card)] border border-line bg-surface p-5"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={r.author.name} src={r.author.avatarUrl ?? undefined} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.author.name}</p>
                    <p className="text-sm text-muted">
                      {r.role === 'renter' ? 'арендатор' : 'владелец'} ·{' '}
                      {new Date(r.publishedAt).toLocaleDateString('ru-RU')}
                    </p>
                  </div>
                  <RatingBadge rating={r.rating} count={1} className="[&>span:last-child]:hidden" />
                </div>
                {r.text && <p className="mt-3 wrap-anywhere">{r.text}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<Star size={26} aria-hidden />} title="Отзывов пока нет" />
        )}
      </section>
    </div>
  );
}
