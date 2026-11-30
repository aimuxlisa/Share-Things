import { formatMoney } from '@sharethings/shared';
import { MapPin, type LucideIcon } from 'lucide-react';
import { CardActions } from '@/features/favorites/CardActions';
import { CardLink } from '@/features/recent/CardLink';
import { CategoryIcon } from '@/lib/categoryIcons';
import { cld, cldSrcSet } from '@/lib/cloudinary';
import { cn } from '@/lib/cn';
import { Badge } from '../ui/Display';
import { RatingBadge } from './Metrics';
import { Perforation } from './Tickets';

export type ItemCardData = {
  id: string;
  title: string;
  area: string;
  distanceKm?: number;
  /** Копейки (D-18). */
  pricePerDay: number;
  deposit: number;
  rating: number;
  reviews: number;
  photoUrl?: string;
  /** Иконка вместо фото: имя из Category.icon или готовый компонент (на сервере). */
  categoryIcon?: string;
  icon?: LucideIcon;
  instantBook?: boolean;
};

const km = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

/** Карточка вещи «Билет» (D-29): фото, название, линия отрыва, цена и залог в корешке. */
export function ItemCard({ item, className }: { item: ItemCardData; className?: string }) {
  const Icon = item.icon;
  return (
    <article
      data-cursor="Смотреть"
      className={cn(
        'group relative flex min-w-0 flex-col rounded-[var(--radius-card)] border border-line bg-surface p-3 transition-[border-color,transform] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--line)_50%,var(--text))]',
        className,
      )}
    >
      <div className="relative grid aspect-[16/10] place-items-center overflow-hidden rounded-[20px] bg-surface-2 text-accent-text">
        {item.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Cloudinary сам отдаёт размер и формат
          <img
            src={cld(item.photoUrl, 480)}
            srcSet={cldSrcSet(item.photoUrl, [320, 480, 720, 960])}
            sizes="(min-width: 1280px) 300px, (min-width: 640px) 45vw, 92vw"
            alt=""
            loading="lazy"
            decoding="async"
            className="card-parallax size-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
          />
        ) : Icon ? (
          <Icon size={64} strokeWidth={1} aria-hidden />
        ) : (
          <CategoryIcon name={item.categoryIcon} size={64} strokeWidth={1} aria-hidden />
        )}
        {item.instantBook && (
          <Badge tone="signal" className="absolute top-3 left-3">
            Мгновенная бронь
          </Badge>
        )}
      </div>

      {/* Кнопки поверх растянутой ссылки, поэтому z-10. */}
      <CardActions
        item={{ id: item.id, title: item.title }}
        className="absolute top-6 right-6 z-10"
      />

      <div className="px-3 pt-4">
        <h3 className="font-display text-lg leading-snug font-bold">
          {/* Растянутая ссылка: вся карточка кликабельна, в разметке одна ссылка. */}
          <CardLink
            entry={{
              id: item.id,
              title: item.title,
              area: item.area,
              pricePerDay: item.pricePerDay,
              deposit: item.deposit,
              rating: item.rating,
              reviews: item.reviews,
              photoUrl: item.photoUrl,
              categoryIcon: item.categoryIcon,
            }}
            className="line-clamp-2 wrap-anywhere after:absolute after:inset-0 after:rounded-[var(--radius-card)] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-[var(--focus)]"
          >
            {item.title}
          </CardLink>
        </h3>
        <p className="mt-1 flex min-w-0 items-center gap-1 text-sm text-muted">
          <MapPin size={14} className="shrink-0" aria-hidden />
          <span className="truncate">
            {item.area}
            {item.distanceKm !== undefined && ` · ${km.format(item.distanceKm)} км`}
          </span>
        </p>
      </div>

      <Perforation className="mx-[-12px] my-4" />

      <div className="mt-auto flex items-center justify-between gap-3 px-3 pb-2">
        <div className="min-w-0">
          <p className="truncate font-mono text-xl font-semibold">
            {formatMoney(item.pricePerDay)}
          </p>
          <p className="text-sm text-muted">
            за сутки ·{' '}
            <span className="whitespace-nowrap">
              {item.deposit > 0 ? `залог ${formatMoney(item.deposit)}` : 'без залога'}
            </span>
          </p>
        </div>
        <RatingBadge rating={item.rating} count={item.reviews} className="shrink-0" />
      </div>
    </article>
  );
}
