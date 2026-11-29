'use client';

import dynamic from 'next/dynamic';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { useMotionAllowed } from './useMotionAllowed';

// three.js грузится отдельным чанком и только когда движение разрешено (TASKS 19.1).
const HeroScene = dynamic(() => import('./HeroScene'), { ssr: false, loading: () => null });

/** Слот 3D-сцены в hero. При reduced-motion или низком FPS — пусто, вёрстка не меняется. */
export function Hero3D({ className }: { className?: string }) {
  const allowed = useMotionAllowed();
  const [slow, setSlow] = useState(false);
  // Цвета сцены читаются из токенов: при смене темы сцена пересоздаётся.
  const { resolvedTheme } = useTheme();
  if (!allowed || slow) return null;
  return (
    <div className={className} aria-hidden>
      <HeroScene key={resolvedTheme} onSlow={() => setSlow(true)} />
    </div>
  );
}
