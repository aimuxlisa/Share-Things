import { Camera, Drill, Projector, Tent, type LucideIcon } from 'lucide-react';
import { CountUp } from '../motion/CountUp';
import Link from 'next/link';
import { BentoCell, BentoGrid } from '../composite/Bento';
import { AiSearch } from './AiSearch';
import { Hero3D } from './Hero3D';
import { HeroMotion } from './HeroMotion';
import { PosterTitle } from './PosterTitle';

const CATEGORIES: { slug: string; label: string; Icon: LucideIcon }[] = [
  { slug: 'tools', label: 'Инструменты', Icon: Drill },
  { slug: 'travel', label: 'Походы', Icon: Tent },
  { slug: 'photo', label: 'Фото и видео', Icon: Camera },
  { slug: 'tech', label: 'Техника', Icon: Projector },
];

/** Hero B «Бенто-дашборд» (D-29) с 3D-сценой справа (TASKS 18.2). */
export function HeroBento({
  nearbyCount,
  radiusKm,
  deals,
}: {
  nearbyCount: number;
  radiusKm: number;
  deals: number;
}) {
  return (
    <HeroMotion>
      <BentoGrid className="lg:auto-rows-[minmax(150px,auto)]">
        <BentoCell
          cols={3}
          rows={2}
          className="hero-cell relative isolate flex flex-col justify-between gap-6 overflow-hidden p-6 sm:p-8"
        >
          <Hero3D className="pointer-events-none absolute top-0 right-0 bottom-28 -z-10 hidden w-[42%] lg:block" />
          <PosterTitle className="hero-title text-[clamp(2.4rem,5.4vw,4.6rem)] lg:max-w-[60%]" />
          <div className="grid gap-3">
            <AiSearch className="max-w-xl" />
            <p className="text-sm text-muted">
              Напишите своими словами — подберём вещи рядом на нужные даты.
            </p>
          </div>
        </BentoCell>

        <BentoCell tone="accent" className="hero-cell flex flex-col justify-between gap-2">
          <p className="text-sm font-medium">Рядом с вами</p>
          <p className="font-mono text-5xl leading-none font-semibold tracking-tight">
            <CountUp value={nearbyCount} />
          </p>
          <p className="text-sm">вещей в радиусе {radiusKm} км</p>
        </BentoCell>

        <BentoCell tone="inverse" className="hero-cell flex flex-col justify-between gap-2">
          <p className="text-sm opacity-75">Сделок через ShareThings</p>
          <p className="font-mono text-5xl leading-none font-semibold tracking-tight">
            <CountUp value={deals} />
          </p>
          <p className="text-sm opacity-75">вещи вернулись владельцам</p>
        </BentoCell>

        {CATEGORIES.map(({ slug, label, Icon }) => (
          <BentoCell key={slug} className="hero-cell p-0 lg:min-h-0">
            <Link
              href={`/catalog?category=${slug}`}
              data-cursor="Открыть"
              className="group flex h-full flex-row-reverse items-center justify-between gap-3 p-5 transition-colors hover:bg-surface-2 lg:flex-col lg:items-start"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text transition-transform duration-200 group-hover:-rotate-12">
                <Icon size={22} aria-hidden />
              </span>
              <span className="min-w-0 font-display text-lg leading-tight font-bold">{label}</span>
            </Link>
          </BentoCell>
        ))}
      </BentoGrid>
    </HeroMotion>
  );
}
