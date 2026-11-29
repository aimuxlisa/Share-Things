'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Camera, CreditCard, ShieldCheck, Undo2 } from 'lucide-react';
import { useRef } from 'react';
import { useMotionAllowed } from './useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STEPS = [
  {
    Icon: CreditCard,
    title: 'Бронь и оплата',
    text: 'Аренда списывается, залог только замораживается на карте.',
  },
  {
    Icon: Camera,
    title: 'Фото при встрече',
    text: 'Обе стороны снимают вещь — протокол хранится в брони.',
  },
  {
    Icon: Undo2,
    title: 'Возврат',
    text: 'Вещь вернулась целой — холд снят, остаются отзывы.',
  },
];

/**
 * Scroll-сцена «Как работает защита» (TASKS 18.5): билет аренды проходит три шага,
 * секция закреплена на время прокрутки. Без движения — те же шаги статичным списком.
 */
export function ProtectionScroll() {
  const root = useRef<HTMLElement>(null);
  const motion = useMotionAllowed();

  useGSAP(
    () => {
      if (!motion) return;
      const mm = gsap.matchMedia();
      // Закрепление только на широких экранах: на телефоне pin мешает прокрутке.
      mm.add('(min-width: 768px)', () => {
        const steps = gsap.utils.toArray<HTMLElement>('[data-step]');
        const tl = gsap.timeline({
          defaults: { ease: 'power2.out' },
          scrollTrigger: {
            trigger: root.current,
            start: 'top top',
            end: '+=1200',
            pin: true,
            scrub: 0.6,
          },
        });
        gsap.set(steps, { opacity: 0.35 });
        steps.forEach((step, k) => {
          tl.to('[data-ticket]', { yPercent: k * 100, duration: 1 }, k === 0 ? 0 : '>');
          tl.to(step, { opacity: 1, duration: 0.5 }, '<');
          if (k > 0) tl.to(steps[k - 1]!, { opacity: 0.35, duration: 0.5 }, '<');
        });
        tl.to('[data-ticket-seal]', { scale: 1, opacity: 1, duration: 0.4 });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [motion] },
  );

  return (
    <section
      ref={root}
      aria-labelledby="protection"
      className="grid min-h-[min(100svh,760px)] content-center gap-8 rounded-[var(--radius-card)] bg-text p-6 text-bg sm:p-10"
    >
      <h2 id="protection" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
        Как защищена сделка
      </h2>
      <div className="grid gap-8 md:grid-cols-[1fr_280px] md:items-start">
        <ol className="grid gap-6">
          {STEPS.map(({ Icon, title, text }, k) => (
            <li key={title} data-step className="flex gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-on-accent">
                <Icon size={22} aria-hidden />
              </span>
              <div>
                <p className="font-mono text-sm opacity-70">0{k + 1}</p>
                <h3 className="font-display text-xl font-bold">{title}</h3>
                <p className="mt-1 max-w-md opacity-75">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="relative hidden h-[300px] md:block" aria-hidden>
          <div
            data-ticket
            className="absolute inset-x-0 top-0 grid h-[100px] content-center gap-1 rounded-[18px] border border-dashed border-current/30 bg-surface px-5 text-text"
          >
            <p className="font-mono text-xs text-muted">БИЛЕТ АРЕНДЫ №000128</p>
            <p className="font-semibold">Дрель Bosch · 3 дня</p>
            <span
              data-ticket-seal
              className="absolute top-3 right-3 grid size-9 scale-50 place-items-center rounded-full bg-accent text-on-accent opacity-0"
            >
              <ShieldCheck size={18} />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
