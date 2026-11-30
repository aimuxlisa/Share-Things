'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Подписка на системную настройку и на классы <html>: `tma`/`lite` ставятся уже после гидратации. */
function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => {
    mq.removeEventListener('change', cb);
    mo.disconnect();
  };
}

/** Внутри Telegram: класс от TelegramProvider или данные запуска в адресе (они есть с первого кадра). */
function inTelegram() {
  return (
    document.documentElement.classList.contains('tma') ||
    /tgWebApp/.test(location.hash + location.search)
  );
}

/**
 * Можно ли тяжёлое движение (3D, GSAP-сцены, плавная прокрутка, переходы) — TASKS 18.7.
 * Нет при prefers-reduced-motion, в облегчённом режиме (`lite`, 12.6), в Telegram Mini App
 * (webview на телефонах не тянет) и на SSR.
 */
export function useMotionAllowed() {
  return useSyncExternalStore(
    subscribe,
    () =>
      !window.matchMedia(QUERY).matches &&
      !document.documentElement.classList.contains('lite') &&
      !inTelegram(),
    () => false,
  );
}
