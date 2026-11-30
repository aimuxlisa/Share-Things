'use client';

import gsap from 'gsap';
import { useEffect, useRef } from 'react';

const KEY = 'st-preloaded';

/**
 * Решение показывать прелоадер принимается до первой отрисовки: класс `preload` на <html>.
 * Только компьютер, первый визит за сессию, без «уменьшить движение» и вне Telegram.
 */
const DECIDE = `try{if(!sessionStorage.getItem('${KEY}')&&matchMedia('(pointer: fine)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/tgWebApp/.test(location.hash+location.search)){document.documentElement.classList.add('preload')}}catch(e){}`;

/** Экран загрузки: счётчик 0→100 и логотип, затем шторка уезжает вверх. */
export function Preloader() {
  const ref = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains('preload') || !ref.current) return;
    sessionStorage.setItem(KEY, '1');
    const n = { v: 0 };
    const tl = gsap.timeline({ onComplete: () => root.classList.remove('preload') });
    tl.to(n, {
      v: 100,
      duration: 1.1,
      ease: 'power2.inOut',
      onUpdate: () => {
        if (num.current) num.current.textContent = String(Math.round(n.v)).padStart(3, '0');
      },
    })
      .to('.pl-word', { yPercent: -110, duration: 0.5, ease: 'power3.in', stagger: 0.05 })
      .to(ref.current, { yPercent: -100, duration: 0.8, ease: 'power4.inOut' }, '-=0.15');
    return () => {
      tl.kill();
      root.classList.remove('preload');
    };
  }, []);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: DECIDE }} />
      <div
        ref={ref}
        aria-hidden
        className="preloader fixed inset-0 z-[200] hidden flex-col justify-between bg-accent p-8 text-on-accent [.preload_&]:flex"
      >
        <span className="overflow-hidden font-display text-2xl font-extrabold uppercase">
          <span className="pl-word inline-block">ShareThings</span>
        </span>
        <span className="flex items-end justify-between overflow-hidden">
          <span className="pl-word inline-block font-display text-xl font-bold uppercase">
            Бери, а не покупай
          </span>
          <span
            ref={num}
            className="pl-word inline-block font-mono text-[clamp(5rem,16vw,14rem)] leading-none font-semibold"
          >
            000
          </span>
        </span>
      </div>
    </>
  );
}
