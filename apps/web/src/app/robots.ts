import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/** robots.txt (TASKS 19.3): личные разделы и служебные страницы не индексируются. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/api/',
        '/admin',
        '/me',
        '/owner',
        '/bookings',
        '/chat',
        '/settings',
        '/favorites',
        '/payments',
        '/pay/',
        '/auth',
        '/ui/',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
