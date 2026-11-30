'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Тонкая розовая линия сверху: сколько страницы уже прокручено. */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotionAllowed();
  useGSAP(
    () => {
      if (!motion) return;
      gsap.fromTo(
        ref.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { start: 0, end: 'max', scrub: 0.3 },
        },
      );
    },
    { dependencies: [motion] },
  );
  return (
    <div
      ref={ref}
      aria-hidden
      className={`fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-accent ${motion ? '' : 'hidden'}`}
    />
  );
}
