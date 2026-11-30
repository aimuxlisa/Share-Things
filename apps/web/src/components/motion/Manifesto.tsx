'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Крупный текст-манифест: слова загораются по одному вслед за прокруткой.
 * Слова из `accent` подсвечиваются розовым.
 */
export function Manifesto({ text, accent }: { text: string; accent: string[] }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const motion = useMotionAllowed();
  useGSAP(
    () => {
      if (!motion) return;
      gsap.fromTo(
        '.mf-word',
        { opacity: 0.15 },
        {
          opacity: 1,
          ease: 'none',
          stagger: 0.1,
          scrollTrigger: { trigger: ref.current, start: 'top 80%', end: 'bottom 45%', scrub: true },
        },
      );
    },
    { scope: ref, dependencies: [motion] },
  );
  return (
    <p
      ref={ref}
      className="max-w-5xl font-display text-[clamp(1.9rem,4.6vw,4rem)] leading-[1.08] font-bold tracking-tight"
    >
      {text.split(' ').map((w, i) => (
        <span
          key={i}
          className={`mf-word ${accent.includes(w.replace(/[.,?!]/g, '')) ? 'text-accent-text' : ''}`}
        >
          {w}{' '}
        </span>
      ))}
    </p>
  );
}
