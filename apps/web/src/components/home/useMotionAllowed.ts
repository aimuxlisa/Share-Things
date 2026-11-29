'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

/**
 * Можно ли тяжёлое движение (3D, сцены прокрутки) — TASKS 18.7.
 * Нет при prefers-reduced-motion, облегчённом режиме (класс `lite`, 12.6) и на SSR.
 */
export function useMotionAllowed() {
  return useSyncExternalStore(
    subscribe,
    () => !window.matchMedia(QUERY).matches && !document.documentElement.classList.contains('lite'),
    () => false,
  );
}
