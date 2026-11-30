'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef, type ReactNode } from 'react';
import { useMotionAllowed } from './useMotionAllowed';

gsap.registerPlugin(useGSAP);

/**
 * Режиссура Hero: слова заголовка поднимаются, плашка «а не» впрыгивает с поворотом,
 * без анимации плиток.
 */
export function HeroMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotionAllowed();

  useGSAP(
    () => {
      if (!motion || !ref.current) return;
      // Плитки не трогаем (сдвиг/масштаб/наклон обрезали поиск и дёргались под мышью) — только слова заголовка.
      gsap
        .timeline({ defaults: { ease: 'power4.out' } })
        .from('.hero-word', { yPercent: 115, duration: 1, stagger: 0.12 }, 0.15)
        .from('.hero-plate', { scale: 0, rotate: -25, duration: 0.9, ease: 'back.out(2.2)' }, 0.45);
    },
    { scope: ref, dependencies: [motion] },
  );

  return <div ref={ref}>{children}</div>;
}
