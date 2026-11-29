import 'server-only';
import { API_PREFIX } from '@sharethings/shared';

/** Серверный рендер ходит в API напрямую, минуя прокси сайта (D-33). */
const API = process.env.API_URL ?? 'http://localhost:4000';

/**
 * GET к API из серверного компонента. null — 404 или API недоступен:
 * страница должна отрисоваться и без данных (например, пока API перезапускается).
 */
export async function serverGet<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const res = await fetch(`${API}${API_PREFIX}${path}`, { next: { revalidate } });
    if (!res.ok) return null;
    return ((await res.json()) as { data: T }).data;
  } catch {
    return null;
  }
}
