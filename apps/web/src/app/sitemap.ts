import type { MetadataRoute } from 'next';
import { serverGet } from '@/lib/serverApi';
import { SITE_URL } from '@/lib/site';

type Seo = { items: { id: string; updatedAt: string }[]; users: string[] };

/** sitemap.xml (TASKS 19.3): статичные страницы, вещи, профили владельцев. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await serverGet<Seo>('/sitemap', 3600);
  const pages = ['', '/catalog', '/premium', '/legal/rules', '/legal/privacy', '/legal/offer'];
  return [
    ...pages.map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: 'daily' as const })),
    ...(data?.items ?? []).map((i) => ({
      url: `${SITE_URL}/items/${i.id}`,
      lastModified: i.updatedAt,
      changeFrequency: 'weekly' as const,
    })),
    ...(data?.users ?? []).map((id) => ({
      url: `${SITE_URL}/u/${id}`,
      changeFrequency: 'weekly' as const,
    })),
  ];
}
