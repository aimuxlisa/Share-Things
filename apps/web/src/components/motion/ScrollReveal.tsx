'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Элементы страницы с [data-reveal] проявляются пачками, когда доходят до экрана. Не меняет разметку. */
export function ScrollReveal() {
  const motion = useMotionAllowed();
  useGSAP(
    () => {
      if (!motion) return;
      const els = gsap.utils.toArray<HTMLElement>('[data-reveal]');
      gsap.set(els, { opacity: 0, y: 48 });
      ScrollTrigger.batch(els, {
        start: 'top 90%',
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1 }),
      });
    },
    { dependencies: [motion] },
  );
  return null;
}
