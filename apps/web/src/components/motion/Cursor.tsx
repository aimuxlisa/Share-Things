'use client';

import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

/**
 * Свой курсор (только мышь): кружок догоняет указатель, над [data-cursor] растёт и показывает подпись.
 * Элементы [data-magnetic] тянутся к курсору.
 */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useMotionAllowed();
  const [label, setLabel] = useState('');
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!motion || !window.matchMedia('(pointer: fine)').matches || !ref.current) return;
    const el = ref.current;
    const x = gsap.quickTo(el, 'x', { duration: 0.35, ease: 'power3' });
    const y = gsap.quickTo(el, 'y', { duration: 0.35, ease: 'power3' });
    let magnet: HTMLElement | null = null;

    const move = (e: PointerEvent) => {
      setOn(true);
      x(e.clientX);
      y(e.clientY);
      const t = e.target instanceof Element ? e.target : null;
      setLabel(t?.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? '');
      const m = t?.closest<HTMLElement>('[data-magnetic]') ?? null;
      if (magnet && magnet !== m) {
        gsap.to(magnet, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1,0.4)' });
      }
      magnet = m;
      if (m) {
        const r = m.getBoundingClientRect();
        gsap.to(m, {
          x: (e.clientX - r.left - r.width / 2) * 0.3,
          y: (e.clientY - r.top - r.height / 2) * 0.3,
          duration: 0.3,
        });
      }
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [motion]);

  return (
    <div
      ref={ref}
      aria-hidden
      style={{ translate: '-50% -50%' }}
      className={`pointer-events-none fixed top-0 left-0 z-[100] items-center justify-center rounded-full bg-accent font-mono text-xs font-semibold text-on-accent transition-[width,height,opacity] duration-300 ${on ? 'flex' : 'hidden'} ${label ? 'h-24 w-24' : 'h-3 w-3 opacity-70'}`}
    >
      {label}
    </div>
  );
}
