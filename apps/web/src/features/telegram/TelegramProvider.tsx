'use client';

import { useTheme } from 'next-themes';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useAuth } from '@/features/auth/AuthProvider';
import { THEME_COLOR } from '@/lib/theme/tokens';
import { getWebApp, isLowEnd, startParamPath } from './tma';

/**
 * Режим Mini App (TASKS 12.1–12.5): ready/expand, автовход по initData,
 * тема и safe-area, системная кнопка «Назад», переход по startapp.
 */
export function TelegramProvider() {
  const router = useRouter();
  const pathname = usePathname();
  const { status, loginTelegram } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const started = useRef(false);

  // Запуск: класс режима, safe-area, тема Telegram, deep-link.
  useEffect(() => {
    const tg = getWebApp();
    if (!tg || started.current) return;
    started.current = true;
    const html = document.documentElement;
    html.classList.add('tma');
    if (isLowEnd()) html.classList.add('lite');
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();
    setTheme(tg.colorScheme);

    const insets = () => {
      const s = tg.safeAreaInset;
      const c = tg.contentSafeAreaInset;
      html.style.setProperty('--tg-top', `${(s?.top ?? 0) + (c?.top ?? 0)}px`);
      html.style.setProperty('--tg-bottom', `${(s?.bottom ?? 0) + (c?.bottom ?? 0)}px`);
    };
    const scheme = () => setTheme(tg.colorScheme);
    insets();
    tg.onEvent('safeAreaChanged', insets);
    tg.onEvent('contentSafeAreaChanged', insets);
    tg.onEvent('themeChanged', scheme);

    const path = startParamPath(tg.initDataUnsafe.start_param);
    if (path) router.replace(path);
  }, [router, setTheme]);

  // Цвет шапки и фона Telegram — из токенов Pink Graphite.
  useEffect(() => {
    const tg = getWebApp();
    if (!tg || (resolvedTheme !== 'light' && resolvedTheme !== 'dark')) return;
    const c = THEME_COLOR[resolvedTheme];
    tg.setHeaderColor(c);
    tg.setBackgroundColor(c);
    tg.setBottomBarColor?.(c);
  }, [resolvedTheme]);

  // Вход без формы: Telegram уже подписал данные пользователя.
  useEffect(() => {
    const tg = getWebApp();
    if (tg && status === 'anonymous') {
      loginTelegram({ initData: tg.initData }).catch(() => undefined);
    }
  }, [status, loginTelegram]);

  // BackButton вместо ссылок «Назад» на всех экранах, кроме главной.
  useEffect(() => {
    const tg = getWebApp();
    if (!tg) return;
    const back = () => router.back();
    if (pathname === '/') tg.BackButton.hide();
    else tg.BackButton.show();
    tg.BackButton.onClick(back);
    return () => tg.BackButton.offClick(back);
  }, [pathname, router]);

  return null;
}
