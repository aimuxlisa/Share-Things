'use client';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(ScrollTrigger);

/** Инерционная прокрутка (Lenis) только на компьютере вне Mini App; синхронизирована с ScrollTrigger. */
export function SmoothScroll() {
  const motion = useMotionAllowed();
  useEffect(() => {
    if (!motion || !window.matchMedia('(pointer: fine)').matches) return;
    if (document.documentElement.classList.contains('tma')) return;
    const lenis = new Lenis({ lerp: 0.1 });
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
