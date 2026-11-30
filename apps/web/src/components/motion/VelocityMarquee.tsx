'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Огромная бегущая строка: едет сама, при прокрутке ускоряется и меняет направление. */
export function VelocityMarquee({ words, inverse }: { words: string[]; inverse?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotionAllowed();
  useGSAP(
    () => {
      if (!motion) return;
      const tween = gsap.to('.vm-track', { xPercent: -50, duration: 30, ease: 'none', repeat: -1 });
      const st = ScrollTrigger.create({
        onUpdate: (self) => {
          const v = gsap.utils.clamp(-6, 6, self.getVelocity() / 300);
          gsap.to(tween, { timeScale: v || 1, duration: 0.2, overwrite: true });
          gsap.to(tween, { timeScale: self.direction, duration: 1.2, delay: 0.2 });
        },
      });
      return () => st.kill();
    },
    { scope: ref, dependencies: [motion] },
  );
  const line = words.map((w) => `${w} ✺ `).join('');
  return (
    <div
      ref={ref}
      aria-hidden
      className={`-mx-5 overflow-hidden py-4 sm:-mx-8 ${inverse ? 'bg-text text-bg' : 'bg-accent text-on-accent'}`}
    >
      <div className="vm-track flex w-max font-display text-5xl font-black whitespace-nowrap uppercase sm:text-8xl">
        <span className="pr-4">{line}</span>
        <span className="pr-4">{line}</span>
      </div>
    </div>
  );
}
