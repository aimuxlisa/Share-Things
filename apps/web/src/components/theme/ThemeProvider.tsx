'use client';

import { ThemeProvider as NextThemes, useTheme } from 'next-themes';
import { useEffect, type ReactNode } from 'react';
import { THEME_COLOR } from '@/lib/theme/tokens';

/** Обновляет цвет полосы браузера (и Telegram) при смене темы. */
function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (resolvedTheme !== 'light' && resolvedTheme !== 'dark') return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.append(meta);
    }
    meta.content = THEME_COLOR[resolvedTheme];
  }, [resolvedTheme]);
  return null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <ThemeColorSync />
      {children}
    </NextThemes>
  );
}
