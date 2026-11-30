'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef, type ReactNode } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Дочерние элементы выезжают снизу каскадом, когда блок входит в экран. */
export function Reveal({
  children,
  className,
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'tbody';
}) {
  const ref = useRef<HTMLElement>(null);
  const motion = useMotionAllowed();
  useGSAP(
    () => {
      if (!motion || !ref.current) return;
      // Только лёгкий сдвиг без прозрачности: если триггер не сработает, блок всё равно виден.
      gsap.from(ref.current.children, {
        y: 24,
        duration: 0.6,
        ease: 'power3.out',
        stagger: 0.06,
        scrollTrigger: { trigger: ref.current, start: 'top 95%', once: true },
      });
    },
    { scope: ref, dependencies: [motion] },
  );
  return (
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  );
}

/** Заголовок секции: номер «(01) /» и слова, поднимающиеся из-под маски. */
export function SectionTitle({
  index,
  children,
  id,
}: {
  index: string;
  children: string;
  id?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const motion = useMotionAllowed();
  useGSAP(
    () => {
      if (!motion) return;
      gsap.from('.word > span', {
        yPercent: 110,
        duration: 0.9,
        ease: 'power4.out',
        stagger: 0.06,
        scrollTrigger: { trigger: ref.current, start: 'top 90%', once: true },
      });
    },
    { scope: ref, dependencies: [motion] },
  );
  return (
    <h2 ref={ref} id={id} className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
      <span className="mb-2 block font-mono text-xs font-medium tracking-widest text-muted uppercase">
        ({index}) /
      </span>
      {children.split(' ').map((w, i) => (
        <span key={i} className="word inline-block overflow-hidden pb-1 align-bottom">
          <span className="inline-block">{w}&nbsp;</span>
        </span>
      ))}
    </h2>
  );
}
