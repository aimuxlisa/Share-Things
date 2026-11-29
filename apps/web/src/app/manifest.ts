import type { MetadataRoute } from 'next';
import { THEME_TOKENS } from '@/lib/theme/tokens';

/** Web App Manifest (TASKS 19.4): установка на главный экран. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ShareThings — бери, а не покупай',
    short_name: 'ShareThings',
    description: 'Аренда вещей у людей рядом под защитой залога и фото-протокола.',
    lang: 'ru',
    start_url: '/',
    display: 'standalone',
    background_color: THEME_TOKENS.dark.bg,
    theme_color: THEME_TOKENS.dark.bg,
    icons: [
      { src: '/icon/192', sizes: '192x192', type: 'image/png' },
      { src: '/icon/512', sizes: '512x512', type: 'image/png' },
      { src: '/icon/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
