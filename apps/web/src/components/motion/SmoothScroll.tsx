'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(ScrollTrigger);

function insideScroller(node: HTMLElement) {
  for (let el: HTMLElement | null = node; el && el !== document.body; el = el.parentElement) {
    if (el.closest('[role="dialog"]')) return true;
    const oy = getComputedStyle(el).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) return true;
  }
  return false;
}

/** Инерционная прокрутка (Lenis) только на компьютере вне Mini App; синхронизирована с ScrollTrigger. */
export function SmoothScroll() {
  const motion = useMotionAllowed();
  useEffect(() => {
    if (!motion || !window.matchMedia('(pointer: fine)').matches) return;
    if (document.documentElement.classList.contains('tma')) return;
    // Внутри любого прокручиваемого блока (чат ИИ, шторки, уведомления, переписка) — родная
    // прокрутка, иначе Lenis съедает колесо.
    const lenis = new Lenis({ lerp: 0.1, prevent: insideScroller });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [motion]);
  return null;
}
