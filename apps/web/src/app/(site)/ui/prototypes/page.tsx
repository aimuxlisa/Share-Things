import { formatMoney } from '@sharethings/shared';
import {
  ArrowRight,
  Camera,
  Drill,
  Heart,
  MapPin,
  Projector,
  Tent,
  type LucideIcon,
} from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { RatingBadge } from '@/components/composite/Metrics';
import { ItemCard } from '@/components/composite/ItemCard';
import { AiSearch } from '@/components/home/AiSearch';
import { HeroBento } from '@/components/home/HeroBento';
import { PosterTitle } from '@/components/home/PosterTitle';
import { Badge } from '@/components/ui/Display';
import { IconButton } from '@/components/ui/IconButton';

export const metadata: Metadata = { title: 'Прототипы', robots: { index: false } };

/** TASKS 2.8: по три варианта hero и карточки вещи для выбора пользователем. */
export default function PrototypesPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-20 py-10">
      <header>
        <p className="font-mono text-sm text-muted">dev · /ui/prototypes</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight">
          Прототипы hero и карточки
        </h1>
        <p className="mt-2 max-w-2xl text-muted">
          Выбраны hero B и карточка B (D-29), они уже на главной. A и C оставлены для сравнения.
        </p>
      </header>
      <Variant
        code="Hero B"
        name="Бенто-дашборд"
        note="Выбран. Поиск, цифры и категории в одной сетке."
      >
        <HeroBento nearbyCount={128} radiusKm={3} savedLabel="2,4 млрд сум" />
      </Variant>
      <Variant
        code="Hero C"
        name="Сцена"
        note="Заголовок по центру, вокруг парящие вещи (место для 3D), ИИ-поиск в центре."
      >
        <HeroScene />
      </Variant>

      <Variant code="Карточка" name="A · B · C" note="Классика, Билет (выбрана), Постер.">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <CardClassic />
          <ItemCard item={{ ...ITEM, id: 'proto', deposit: 500000, icon: Tent }} />
          <CardPoster />
        </div>
      </Variant>
    </div>
  );
}

function Variant({
  code,
  name,
  note,
  children,
}: {
  code: string;
  name: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Badge tone="solid">{code}</Badge>
        <h2 className="font-display text-2xl font-bold">{name}</h2>
        <p className="text-muted">{note}</p>
      </div>
      <div className="rounded-[calc(var(--radius-card)+8px)] border border-dashed border-line p-2 sm:p-4">
        {children}
      </div>
    </section>
  );
}

/* ---------- Hero ---------- */

function HeroScene() {
  const floating: [LucideIcon, string][] = [
    [Drill, 'top-6 left-[6%] -rotate-12'],
    [Tent, 'top-10 right-[8%] rotate-6'],
    [Camera, 'bottom-24 left-[10%] rotate-6'],
    [Projector, 'bottom-20 right-[6%] -rotate-6'],
  ];
  return (
    <div className="relative grid min-h-[520px] place-items-center overflow-hidden rounded-[var(--radius-card)] bg-surface px-4 py-16">
      {floating.map(([Icon, pos], i) => (
        <span
          key={i}
          aria-hidden
          className={`absolute hidden size-24 place-items-center rounded-[28px] border border-line bg-surface-2 text-accent-text sm:grid ${pos}`}
        >
          <Icon size={40} strokeWidth={1.25} />
        </span>
      ))}
      <div className="relative grid w-full max-w-3xl grid-cols-[minmax(0,1fr)] justify-items-center gap-6 text-center">
        <Badge tone="accent">Залог через холд · фото-протокол</Badge>
        <PosterTitle as="h3" className="text-[clamp(2.5rem,7vw,5.5rem)]" />
        <AiSearch className="w-full max-w-xl" />
        <p className="text-sm text-muted">
          Популярно: шуруповёрт · палатка · GoPro · проектор · чемодан
        </p>
      </div>
    </div>
  );
}

/* ---------- Карточки ---------- */

const ITEM = {
  title: 'Палатка Naturehike Cloud Up 3',
  area: 'Мирзо-Улугбек',
  distance: '1,2 км',
  distanceKm: 1.2,
  price: 60000,
  pricePerDay: 60000,
  rating: 4.9,
  reviews: 37,
};

function Photo({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div
      className={`relative grid place-items-center overflow-hidden bg-surface-2 text-accent-text ${className ?? ''}`}
    >
      <Tent size={64} strokeWidth={1} aria-hidden />
      {children}
    </div>
  );
}

function FavButton({ className }: { className?: string }) {
  return (
    <IconButton label="В избранное" variant="secondary" className={className}>
      <Heart size={18} aria-hidden />
    </IconButton>
  );
}

function CardClassic() {
  return (
    <article className="group grid gap-3">
      <Photo className="aspect-[4/3] rounded-[var(--radius-card)]">
        <FavButton className="absolute top-3 right-3" />
        <Badge tone="signal" className="absolute top-4 left-4">
          Свободно сегодня
        </Badge>
      </Photo>
      <div className="grid gap-1 px-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold">{ITEM.title}</h3>
          <RatingBadge rating={ITEM.rating} count={ITEM.reviews} />
        </div>
        <p className="flex items-center gap-1 text-sm text-muted">
          <MapPin size={14} aria-hidden /> {ITEM.area} · {ITEM.distance}
        </p>
        <p className="mt-1">
          <span className="font-mono font-semibold">{formatMoney(ITEM.price)}</span>
          <span className="text-muted"> / сутки</span>
        </p>
      </div>
    </article>
  );
}

function CardPoster() {
  return (
    <article className="relative overflow-hidden rounded-[var(--radius-card)]">
      <Photo className="aspect-[4/5]" />
      <FavButton className="absolute top-3 right-3" />
      <span className="absolute top-4 left-4 rounded-full bg-accent px-3 py-1.5 font-mono text-sm font-semibold text-on-accent">
        {formatMoney(ITEM.price)}/сут
      </span>
      <div className="absolute inset-x-3 bottom-3 rounded-[20px] bg-text p-4 text-bg">
        <h3 className="font-display text-lg leading-snug font-bold">{ITEM.title}</h3>
        <div className="mt-2 flex items-center justify-between gap-3 text-sm">
          <span className="opacity-75">
            {ITEM.area} · {ITEM.distance}
          </span>
          <span className="inline-flex items-center gap-1">
            ★ {String(ITEM.rating).replace('.', ',')}
            <ArrowRight size={16} aria-hidden />
          </span>
        </div>
      </div>
    </article>
  );
}
