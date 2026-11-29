import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Unbounded } from 'next/font/google';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { Toaster } from '@/components/ui/Toaster';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { TelegramProvider } from '@/features/telegram/TelegramProvider';
import { FavoritesProvider } from '@/features/favorites/FavoritesProvider';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { ServiceWorker } from '@/components/layout/ServiceWorker';
import { SITE_URL } from '@/lib/site';
import { THEME_COLOR } from '@/lib/theme/tokens';
import './globals.css';

const unbounded = Unbounded({
  subsets: ['latin', 'cyrillic'],
  weight: ['500', '700', '800'],
  variable: '--font-unbounded',
  display: 'swap',
});
const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter', display: 'swap' });
const jetbrains = JetBrains_Mono({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-jetbrains',
  display: 'swap',
});

const DESCRIPTION =
  'Аренда вещей у людей рядом: инструменты, туризм, техника. Залог, фото-протокол и отзывы защищают каждую сделку.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'ShareThings — бери, а не покупай', template: '%s · ShareThings' },
  description: DESCRIPTION,
  // Общие OG-поля (TASKS 19.3); страницы вещей и профилей дополняют их своими.
  openGraph: {
    type: 'website',
    siteName: 'ShareThings',
    locale: 'ru_RU',
    title: 'ShareThings — бери, а не покупай',
    description: DESCRIPTION,
  },
  twitter: { card: 'summary_large_image' },
  alternates: { canonical: '/' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLOR.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLOR.dark },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ru"
      suppressHydrationWarning
      className={`${unbounded.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <body>
        {/* SDK Mini App; вне Telegram ничего не делает (TASKS 12.1). */}
        <Script src="https://telegram.org/js/telegram-web-app.js?59" strategy="beforeInteractive" />
        <ServiceWorker />
        <ThemeProvider>
          <AuthProvider>
            <TelegramProvider />
            <FavoritesProvider>
              <TooltipProvider>
                {children}
                <Toaster />
              </TooltipProvider>
            </FavoritesProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
