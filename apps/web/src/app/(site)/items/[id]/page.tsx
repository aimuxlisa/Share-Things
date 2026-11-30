import { formatMoney, ITEM_CONDITION_LABEL, trustLevel } from '@sharethings/shared';
import {
  BadgeCheck,
  Camera,
  CircleDollarSign,
  Eye,
  LifeBuoy,
  MapPin,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ItemCard, type ItemCardData } from '@/components/composite/ItemCard';
import { RatingBadge, TrustMeter } from '@/components/composite/Metrics';
import { Avatar, Badge } from '@/components/ui/Display';
import { StartChatButton } from '@/features/chat/StartChatButton';
import { BookingPanel } from '@/features/item/BookingPanel';
import { Gallery } from '@/features/item/Gallery';
import { ModelPreview } from '@/features/item/ModelPreview';
import {
  AreaMap,
  ReportButton,
  ReviewsSection,
  ShareButton,
  ViewTracker,
} from '@/features/item/ItemClient';
import type { ItemDetail } from '@/features/items/types';
import { serverGet } from '@/lib/serverApi';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import type { CSSProperties } from 'react';

type Props = { params: Promise<{ id: string }> };

const VERIFIED = { email: 'Email', telegram: 'Telegram', phone: 'Телефон' } as const;

const PROTECTION: { Icon: LucideIcon; title: string; text: string }[] = [
  {
    Icon: CircleDollarSign,
    title: 'Залог — холд',
    text: 'Деньги замораживаются на карте и возвращаются после сделки.',
  },
  {
    Icon: Camera,
    title: 'Фото-протокол',
    text: 'Фото при выдаче и возврате — доказательства в любом споре.',
  },
  {
    Icon: LifeBuoy,
    title: 'Поддержка',
    text: 'Если что-то пошло не так, модератор разберёт спор за 48 часов.',
  },
];

async function getItem(id: string) {
  return serverGet<ItemDetail>(`/items/${encodeURIComponent(id)}`, 30);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await getItem((await params).id);
  if (!item) return { title: 'Объявление не найдено' };
  const description = `${formatMoney(item.pricePerDay)} в сутки, ${item.areaLabel}. ${item.description.slice(0, 140)}`;
  return {
    title: item.title,
    description,
    openGraph: {
      title: `${item.title} — аренда`,
      description,
      images: item.photos[0] ? [item.photos[0].url] : undefined,
    },
  };
}

/** Карточка вещи (TASKS 7.1–7.11). Серверный рендер ради SEO, интерактив — островками. */
export default async function ItemPage({ params }: Props) {
  const { id } = await params;
  const [item, similar] = await Promise.all([
    getItem(id),
    serverGet<(ItemCardData & { categoryIcon: string })[]>(
      `/items/${encodeURIComponent(id)}/similar`,
      300,
    ),
  ]);
  if (!item) notFound();

  const level = trustLevel(item.owner.trustScore);
  const reply =
    item.owner.responseMinutesMedian == null
      ? null
      : item.owner.responseMinutesMedian < 60
        ? `${item.owner.responseMinutesMedian} мин`
        : `${Math.round(item.owner.responseMinutesMedian / 60)} ч`;

  // Разметка Product для поисковиков (SPEC § 10.6).
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: item.title,
    description: item.description,
    image: item.photos.map((p) => p.url),
    category: item.category.nameRu,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'RUB',
      price: (item.pricePerDay / 100).toFixed(2),
      availability: 'https://schema.org/InStock',
    },
    ...(item.ratingCount > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: item.ratingAvg.toFixed(1),
        reviewCount: item.ratingCount,
      },
    }),
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 py-6 sm:py-10">
      <script
        type="application/ld+json"
        // JSON.stringify экранирует строки; «<» дополнительно, чтобы не закрыть тег script.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <ViewTracker
        entry={{
          id: item.id,
          title: item.title,
          area: item.areaLabel,
          pricePerDay: item.pricePerDay,
          deposit: item.deposit,
          rating: item.ratingAvg,
          reviews: item.ratingCount,
          photoUrl: item.photos[0]?.url,
          categoryIcon: item.category.icon,
        }}
      />

      <nav aria-label="Навигация" className="-mb-6 text-sm text-muted">
        <Link href="/catalog" className="hover:text-text">
          Каталог
        </Link>{' '}
        /{' '}
        <Link href={`/catalog?category=${item.category.slug}`} className="hover:text-text">
          {item.category.nameRu}
        </Link>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:[&>:not([data-booking])]:col-start-1">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className="card-in grid">
            <Gallery photos={item.photos} title={item.title} categoryIcon={item.category.icon} />
          </div>
          {item.model3dUrl && <ModelPreview url={item.model3dUrl} title={item.title} />}
        </div>

        <header
          style={{ '--i': 3 } as CSSProperties}
          className="card-in grid grid-cols-[minmax(0,1fr)] gap-3"
        >
          <div className="flex flex-wrap gap-2">
            {item.instantBook && <Badge tone="signal">Мгновенная бронь</Badge>}
            <Badge>{ITEM_CONDITION_LABEL[item.condition]}</Badge>
            {item.status !== 'active' && <Badge tone="danger">Не опубликовано</Badge>}
          </div>
          <h1 className="font-display text-[1.75rem] leading-tight font-extrabold tracking-tight hyphens-auto wrap-break-word sm:text-4xl">
            {item.title}
          </h1>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
            <span className="inline-flex items-center gap-1">
              <MapPin size={16} aria-hidden /> {item.areaLabel}
            </span>
            <RatingBadge rating={item.ratingAvg} count={item.ratingCount} />
            <span className="inline-flex items-center gap-1">
              <Eye size={16} aria-hidden /> {item.viewsCount.toLocaleString('ru-RU')} просмотров
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <ShareButton title={item.title} />
            {!item.isOwner && (
              <StartChatButton
                target={{ itemId: item.id }}
                label="Написать владельцу"
                variant="ghost"
              />
            )}
            <ReportButton targetId={item.id} />
          </div>
        </header>

        {/* Одна панель: на телефоне — сразу после заголовка, на десктопе — липкая справа. */}
        <div data-booking className="lg:col-start-2 lg:row-span-7 lg:row-start-1">
          <div className="lg:sticky lg:top-24">
            <BookingPanel
              itemId={item.id}
              ownerId={item.owner.id}
              pricePerDay={item.pricePerDay}
              instantBook={item.instantBook}
            />
          </div>
        </div>

        <section
          aria-labelledby="owner"
          className="rounded-[var(--radius-card)] border border-line bg-surface p-6"
        >
          <h2 id="owner" className="sr-only">
            Владелец
          </h2>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={item.owner.name} src={item.owner.avatarUrl ?? undefined} size="lg" />
            <div className="min-w-0 flex-1">
              <Link
                href={`/u/${item.owner.id}`}
                className="font-display text-lg font-bold hover:underline"
              >
                {item.owner.name}
              </Link>
              <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                <RatingBadge rating={item.owner.ratingAvg} count={item.owner.ratingCount} />
                <span>{item.owner.dealsCount} сделок</span>
                {reply && (
                  <span className="inline-flex items-center gap-1">
                    <Timer size={14} aria-hidden /> отвечает за {reply}
                  </span>
                )}
              </p>
            </div>
            <div className="w-full sm:w-56">
              <TrustMeter score={item.owner.trustScore} />
            </div>
          </div>
          {item.owner.verified.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {item.owner.verified.map((v) => (
                <Badge key={v} tone="signal">
                  <BadgeCheck size={14} aria-hidden /> {VERIFIED[v]}
                </Badge>
              ))}
              {level.id === 'superhost' && <Badge tone="accent">Супер-хост</Badge>}
            </div>
          )}
        </section>

        <section data-reveal aria-labelledby="about" className="grid gap-3">
          <h2 id="about" className="font-display text-2xl font-bold">
            Описание
          </h2>
          <p className="leading-relaxed whitespace-pre-line wrap-anywhere">{item.description}</p>
          <dl className="mt-2 grid gap-3 sm:grid-cols-3">
            <Fact label="Срок аренды" value={`${item.minDays}–${item.maxDays} суток`} />
            <Fact
              label="Скидки"
              value={
                item.weekDiscountPct || item.monthDiscountPct
                  ? [
                      item.weekDiscountPct && `−${item.weekDiscountPct} % от 7 сут.`,
                      item.monthDiscountPct && `−${item.monthDiscountPct} % от 28 сут.`,
                    ]
                      .filter(Boolean)
                      .join(', ')
                  : 'нет'
              }
            />
            <Fact
              label="Залог"
              value={item.deposit ? `${formatMoney(item.deposit)}, холд` : 'без залога'}
            />
          </dl>
          {item.rules && (
            <div className="mt-2 rounded-[var(--radius-ctl)] bg-surface-2 p-4">
              <p className="text-sm font-semibold">Правила владельца</p>
              <p className="mt-1 whitespace-pre-line wrap-anywhere">{item.rules}</p>
            </div>
          )}
        </section>

        <section data-reveal aria-labelledby="protection" className="grid gap-4">
          <h2 id="protection" className="font-display text-2xl font-bold">
            Сделка под защитой
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {PROTECTION.map(({ Icon, title, text }) => (
              <li
                key={title}
                className="rounded-[var(--radius-card)] border border-line bg-surface p-5"
              >
                <Icon size={24} strokeWidth={1.5} className="text-accent-text" aria-hidden />
                <p className="mt-3 font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section data-reveal aria-labelledby="reviews" className="grid gap-4">
          <h2 id="reviews" className="font-display text-2xl font-bold">
            Отзывы
          </h2>
          <ReviewsSection itemId={item.id} total={item.ratingCount} />
        </section>

        <section data-reveal aria-labelledby="where" className="grid gap-4">
          <h2 id="where" className="font-display text-2xl font-bold">
            Где забрать
          </h2>
          <div className="h-72 overflow-hidden rounded-[var(--radius-card)] border border-line">
            <AreaMap lat={item.approx.lat} lng={item.approx.lng} />
          </div>
          <p className="text-sm text-muted">
            {item.areaLabel}. Точный адрес и телефон владельца появятся после оплаты брони.
          </p>
        </section>
      </div>

      {similar && similar.length > 0 && (
        <section
          data-reveal
          aria-labelledby="similar"
          className="grid grid-cols-[minmax(0,1fr)] gap-5"
        >
          <h2 id="similar" className="font-display text-2xl font-bold">
            Похожие рядом
          </h2>
          <div className="grid auto-cols-[minmax(260px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-2">
            {similar.map((s) => (
              <ItemCard key={s.id} item={s} />
            ))}
          </div>
        </section>
      )}
      <ScrollReveal />
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius-ctl)] bg-surface-2 px-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
