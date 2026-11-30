'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Link from 'next/link';
import { useRef } from 'react';
import { cld } from '@/lib/cloudinary';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type CloudPhoto = { id: string; title: string; photoUrl: string };

/** Места фото: позиция в %, ширина, скорость параллакса (чем больше — тем быстрее летит) и наклон. */
const SPOTS = [
  { top: 4, left: 3, w: 'w-[26%] sm:w-[16%]', speed: 1.6, rot: -6 },
  { top: 10, left: 72, w: 'w-[24%] sm:w-[14%]', speed: 0.8, rot: 5 },
  { top: 58, left: 6, w: 'w-[22%] sm:w-[13%]', speed: 1.1, rot: 4 },
  { top: 64, left: 70, w: 'w-[28%] sm:w-[17%]', speed: 1.8, rot: -4 },
  { top: 2, left: 40, w: 'w-[18%] sm:w-[11%]', speed: 0.5, rot: 3 },
  { top: 74, left: 40, w: 'w-[20%] sm:w-[12%]', speed: 1.3, rot: -3 },
  { top: 34, left: 86, w: 'w-[14%] sm:w-[10%]', speed: 2.2, rot: 8 },
  { top: 32, left: 0, w: 'w-[14%] sm:w-[9%]', speed: 2, rot: -9 },
];

/**
 * Облако фото вещей: при прокрутке снимки разлетаются с разной скоростью и выпрямляются,
 * надпись в центре вырастает. Без движения — та же композиция статично.
 */
export function PhotoCloud({ photos }: { photos: CloudPhoto[] }) {
  const ref = useRef<HTMLElement>(null);
  const motion = useMotionAllowed();

  useGSAP(
    () => {
      if (!motion) return;
      const st = { trigger: ref.current, start: 'top bottom', end: 'bottom top', scrub: 0.8 };
      gsap.utils.toArray<HTMLElement>('.pc-photo').forEach((el) => {
        const speed = Number(el.dataset.speed);
        gsap.fromTo(
          el,
          { yPercent: 120 * speed, rotation: Number(el.dataset.rot) * 2.5 },
          { yPercent: -120 * speed, rotation: 0, ease: 'none', scrollTrigger: st },
        );
      });
      gsap.fromTo(
        '.pc-title',
        { scale: 0.7, opacity: 0.2 },
        {
          scale: 1,
          opacity: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: ref.current,
            start: 'top 85%',
            end: 'center center',
            scrub: 0.6,
          },
        },
      );
    },
    { scope: ref, dependencies: [motion] },
  );

  if (photos.length < 4) return null;
  return (
    <section
      ref={ref}
      aria-label="Вещи рядом"
      className="relative -mx-5 grid min-h-[80vh] place-items-center overflow-hidden sm:-mx-8 sm:min-h-[110vh]"
    >
      {photos.slice(0, SPOTS.length).map((p, i) => {
        const s = SPOTS[i]!;
        return (
          <Link
            key={p.id}
            href={`/items/${p.id}`}
            data-cursor="Смотреть"
            data-speed={s.speed}
            data-rot={s.rot}
            className={`pc-photo absolute ${s.w} aspect-[4/5] overflow-hidden rounded-[20px] border border-line bg-surface-2 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.45)]`}
            style={{ top: `${s.top}%`, left: `${s.left}%`, rotate: `${s.rot}deg` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary сам отдаёт размер */}
            <img
              src={cld(p.photoUrl, 360)}
              alt={p.title}
              loading="lazy"
              className="size-full object-cover"
            />
          </Link>
        );
      })}
      <h2 className="pc-title pointer-events-none relative z-10 text-center font-display text-[clamp(2.6rem,9vw,8.5rem)] leading-[0.9] font-black tracking-[-0.04em] uppercase">
        Всё, что
        <br />
        <span className="inline-block -rotate-2 rounded-[0.14em] bg-accent px-[0.12em] text-on-accent">
          нужно
        </span>
        <br />
        уже рядом
      </h2>
    </section>
  );
}
