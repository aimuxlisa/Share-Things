'use client';

import { useEffect } from 'react';

/** Регистрация service worker (TASKS 19.4). В dev не регистрируется: мешал бы горячей перезагрузке. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  }, []);
  return null;
}
