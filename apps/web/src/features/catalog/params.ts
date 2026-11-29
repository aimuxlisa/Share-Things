import { ITEM_SORTS } from '@sharethings/shared';

/** Фильтры каталога в URL (TASKS 6.3). Цены — в рублях: так ссылка читается человеком. */
export type CatalogFilters = {
  q?: string;
  category?: string;
  priceMin?: number;
  priceMax?: number;
  from?: string;
  to?: string;
  rating?: number;
  instant?: boolean;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  sort: (typeof ITEM_SORTS)[number];
  view: 'list' | 'map';
};

const num = (v: string | null) => {
  if (v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};
const date = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);

export function parseFilters(sp: URLSearchParams): CatalogFilters {
  const sort = sp.get('sort');
  const lat = num(sp.get('lat'));
  const lng = num(sp.get('lng'));
  return {
    q: sp.get('q')?.trim() || undefined,
    category: sp.get('category') || undefined,
    priceMin: num(sp.get('priceMin')),
    priceMax: num(sp.get('priceMax')),
    from: date(sp.get('from')),
    to: date(sp.get('to')),
    rating: num(sp.get('rating')),
    instant: sp.get('instant') === '1' || undefined,
    lat: lat !== undefined && lng !== undefined ? lat : undefined,
    lng: lat !== undefined && lng !== undefined ? lng : undefined,
    radiusKm: num(sp.get('radiusKm')),
    sort: (ITEM_SORTS as readonly string[]).includes(sort ?? '')
      ? (sort as CatalogFilters['sort'])
      : 'relevance',
    view: sp.get('view') === 'map' ? 'map' : 'list',
  };
}

/** Фильтры → строка адреса каталога (без значений по умолчанию). */
export function filtersToSearch(f: Partial<CatalogFilters>): string {
  const sp = new URLSearchParams();
  const set = (k: string, v: string | number | undefined) => {
    if (v !== undefined && v !== '') sp.set(k, String(v));
  };
  set('q', f.q);
  set('category', f.category);
  set('priceMin', f.priceMin);
  set('priceMax', f.priceMax);
  set('from', f.from);
  set('to', f.to);
  set('rating', f.rating);
  if (f.instant) sp.set('instant', '1');
  set('lat', f.lat);
  set('lng', f.lng);
  set('radiusKm', f.radiusKm);
  if (f.sort && f.sort !== 'relevance') sp.set('sort', f.sort);
  if (f.view === 'map') sp.set('view', 'map');
  return sp.toString();
}

/** Фильтры → запрос к API: рубли в копейки, булево в строку (D-18). */
export function filtersToApi(f: CatalogFilters, extra: Record<string, string> = {}): string {
  const sp = new URLSearchParams(extra);
  if (f.q) sp.set('q', f.q);
  if (f.category) sp.set('category', f.category);
  if (f.priceMin !== undefined) sp.set('priceMin', String(Math.round(f.priceMin * 100)));
  if (f.priceMax !== undefined) sp.set('priceMax', String(Math.round(f.priceMax * 100)));
  if (f.from) sp.set('from', f.from);
  if (f.to) sp.set('to', f.to);
  if (f.rating) sp.set('rating', String(f.rating));
  if (f.instant) sp.set('instant', 'true');
  if (f.lat !== undefined && f.lng !== undefined) {
    sp.set('lat', String(f.lat));
    sp.set('lng', String(f.lng));
    if (f.radiusKm) sp.set('radiusKm', String(f.radiusKm));
  }
  // Без точки «ближе» API отсортирует по новизне.
  sp.set('sort', f.sort);
  return sp.toString();
}

/** Сколько фильтров выбрано — для бейджа на кнопке «Фильтры». */
export function activeFilterCount(f: CatalogFilters): number {
  return [
    f.category,
    f.priceMin,
    f.priceMax,
    f.from,
    f.rating,
    f.instant,
    f.lat !== undefined ? 1 : undefined,
  ].filter((v) => v !== undefined).length;
}
