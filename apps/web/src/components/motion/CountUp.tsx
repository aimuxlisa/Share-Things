'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(useGSAP);

/** Число накручивается от нуля при загрузке. */
export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const motion = useMotionAllowed();
  useGSAP(
    () => {
      if (!motion || !ref.current) return;
      const n = { v: 0 };
      gsap.to(n, {
        v: value,
        duration: 1.8,
        ease: 'power2.out',
        onUpdate: () => {
          if (ref.current) ref.current.textContent = Math.round(n.v).toLocaleString('ru-RU');
        },
      });
    },
    { dependencies: [motion, value] },
  );
  return <span ref={ref}>{value.toLocaleString('ru-RU')}</span>;
}
