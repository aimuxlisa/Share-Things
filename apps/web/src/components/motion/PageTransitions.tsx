'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useMotionAllowed } from '../home/useMotionAllowed';

/**
 * Переходы между страницами через View Transitions API: перехватывает клики по внутренним
 * ссылкам, старая страница уходит, новая выезжает. Фото карточки «перелетает» в галерею вещи.
 * Без поддержки API или при уменьшенном движении — обычная навигация.
 */
export function PageTransitions() {
  const router = useRouter();
  const pathname = usePathname();
  const motion = useMotionAllowed();
  const done = useRef<(() => void) | null>(null);

  useEffect(() => {
    done.current?.();
    done.current = null;
  }, [pathname]);

  useEffect(() => {
    if (!motion || !('startViewTransition' in document)) return;
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a') : null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      e.preventDefault();
      e.stopPropagation(); // иначе Next Link сам начнёт навигацию без перехода

      // Фото кликнутой карточки получает то же имя, что и галерея на странице вещи.
      const photo = a.closest('article')?.querySelector<HTMLElement>('img, svg');
      if (photo && url.pathname.startsWith('/items/'))
        photo.style.viewTransitionName = 'item-photo';

      const root = document.documentElement;
      root.classList.add('vt-nav');
      const href = url.pathname + url.search + url.hash;
      let pushed = false;
      const go = () => {
        if (pushed) return;
        pushed = true;
        router.push(href);
      };
      const t = document.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            done.current = resolve;
            go();
            setTimeout(resolve, 3000);
          }),
      );
      // Вкладка в фоне не рисует кадры — колбэк перехода может не вызваться; навигация важнее.
      setTimeout(go, 500);
      t.finished.finally(() => {
        root.classList.remove('vt-nav');
        if (photo) photo.style.viewTransitionName = '';
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [motion, router]);

  return null;
}
