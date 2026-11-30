'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef, type ReactNode } from 'react';
import { useMotionAllowed } from './useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Режиссура Hero: слова заголовка поднимаются, плашка «а не» впрыгивает с поворотом,
 * плитки бенто собираются каскадом, иконки категорий докручиваются.
 * При прокрутке заголовок уезжает медленнее страницы (параллакс), на мыши плитки слегка наклоняются.
 */
export function HeroMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotionAllowed();

  useGSAP(
    () => {
      if (!motion || !ref.current) return;
      const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
      tl.from('.hero-cell', {
        y: 50,
        scale: 0.94,
        opacity: 0,
        duration: 1,
        stagger: { each: 0.07, from: 'start' },
      })
        .from('.hero-word', { yPercent: 115, duration: 1, stagger: 0.12 }, 0.15)
        .from('.hero-plate', { scale: 0, rotate: -25, duration: 0.9, ease: 'back.out(2.2)' }, 0.45)
        .fromTo(
          '.hero-icon',
          { rotation: -180, scale: 0 },
          { rotation: 0, scale: 1, duration: 0.8, stagger: 0.08, clearProps: 'transform' },
          0.5,
        );

      gsap.to('.hero-title', {
        yPercent: -25,
        ease: 'none',
        scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true },
      });

      if (!window.matchMedia('(pointer: fine)').matches) return;
      const cells = gsap.utils.toArray<HTMLElement>('.hero-cell');
      const handlers = cells.map((cell) => {
        const rx = gsap.quickTo(cell, 'rotationX', { duration: 0.5, ease: 'power3' });
        const ry = gsap.quickTo(cell, 'rotationY', { duration: 0.5, ease: 'power3' });
        const move = (e: PointerEvent) => {
          const r = cell.getBoundingClientRect();
          const k = r.width > 500 ? 2 : 8;
          ry(((e.clientX - r.left) / r.width - 0.5) * k);
          rx(-((e.clientY - r.top) / r.height - 0.5) * k);
        };
        const leave = () => {
          rx(0);
          ry(0);
        };
        cell.addEventListener('pointermove', move);
        cell.addEventListener('pointerleave', leave);
        return () => {
          cell.removeEventListener('pointermove', move);
          cell.removeEventListener('pointerleave', leave);
        };
      });
      return () => handlers.forEach((off) => off());
    },
    { scope: ref, dependencies: [motion] },
  );

  return (
    <div ref={ref} className="[perspective:1200px]">
      {children}
    </div>
  );
}
