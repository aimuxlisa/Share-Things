'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const WORD = 'SHARETHINGS';

/** Логотип во всю ширину подвала: буквы поднимаются по одной, пока подвал въезжает в экран. */
export function FooterWordmark() {
  const ref = useRef<HTMLParagraphElement>(null);
  const motion = useMotionAllowed();
  useGSAP(
    () => {
      if (!motion) return;
      gsap.from('.fw-letter', {
        yPercent: 100,
        ease: 'none',
        stagger: 0.05,
        scrollTrigger: {
          trigger: ref.current,
          start: 'top bottom',
          end: 'bottom bottom',
          scrub: 0.6,
        },
      });
    },
    { scope: ref, dependencies: [motion] },
  );
  return (
    <p
      ref={ref}
      aria-hidden
      className="mt-10 flex justify-center overflow-hidden px-2 font-display text-[11.5vw] leading-[0.8] font-black tracking-[-0.04em] select-none"
    >
      {WORD.split('').map((ch, i) => (
        <span key={i} className={`fw-letter inline-block ${i >= 5 ? 'text-accent-text' : ''}`}>
          {ch}
        </span>
      ))}
    </p>
  );
}
