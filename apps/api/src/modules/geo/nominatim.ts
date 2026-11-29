/**
 * Геокодер OpenStreetMap Nominatim (D-07).
 * Правила сервиса: не чаще 1 запроса в секунду, понятный User-Agent, кэширование.
 * https://operations.osmfoundation.org/policies/nominatim/
 */

const BASE = 'https://nominatim.openstreetmap.org';
const USER_AGENT = 'ShareThings/0.1 (diploma project; rental marketplace)';
const TTL_MS = 24 * 3_600_000;

export type NominatimAddress = Partial<
  Record<
    | 'road'
    | 'house_number'
    | 'neighbourhood'
    | 'quarter'
    | 'suburb'
    | 'city_district'
    | 'district'
    | 'town'
    | 'city'
    | 'village'
    | 'state',
    string
  >
>;

export type GeoPlace = { lat: number; lng: number; label: string; area: string };

/** Район для публичной карточки: точный адрес наружу не уходит (AC-07). */
export function pickArea(a: NominatimAddress): string {
  const raw =
    a.city_district ??
    a.suburb ??
    a.district ??
    a.quarter ??
    a.neighbourhood ??
    a.town ??
    a.village ??
    a.city ??
    '';
  // «Mirzo Ulug'bek tumani» / «Юнусабадский район» → короче для карточки.
  return raw.replace(/\s+(tumani|район|district)$/i, '').trim();
}

/** Короткий адрес для подсказки: улица и дом. */
export function shortLabel(a: NominatimAddress, fallback: string): string {
  const street = [a.road, a.house_number].filter(Boolean).join(', ');
  return street || fallback.split(',').slice(0, 2).join(',').trim();
}

type Raw = { lat: string; lon: string; display_name: string; address?: NominatimAddress };

function toPlace(r: Raw): GeoPlace {
  const a = r.address ?? {};
  return {
    lat: Number(r.lat),
    lng: Number(r.lon),
    label: shortLabel(a, r.display_name),
    area: pickArea(a) || shortLabel(a, r.display_name),
  };
}

export class Nominatim {
  private cache = new Map<string, { at: number; value: unknown }>();
  private queue: Promise<unknown> = Promise.resolve();
  private last = 0;

  constructor(
    private readonly fetchFn: typeof fetch = fetch,
    private readonly minIntervalMs = 1100,
  ) {}

  async search(q: string, near?: { lat: number; lng: number }): Promise<GeoPlace[]> {
    const params = new URLSearchParams({
      q,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '5',
      'accept-language': 'ru',
    });
    if (near) {
      // Предпочитаем результаты в радиусе ~30 км от города демо-данных.
      const d = 0.3;
      params.set('viewbox', `${near.lng - d},${near.lat + d},${near.lng + d},${near.lat - d}`);
    }
    const rows = await this.get<Raw[]>(`/search?${params}`);
    return rows.map(toPlace);
  }

  async reverse(lat: number, lng: number): Promise<GeoPlace | null> {
    const params = new URLSearchParams({
      lat: lat.toFixed(5),
      lon: lng.toFixed(5),
      format: 'jsonv2',
      addressdetails: '1',
      zoom: '18',
      'accept-language': 'ru',
    });
    const row = await this.get<Raw & { error?: string }>(`/reverse?${params}`);
    return row.error ? null : toPlace(row);
  }

  private get<T>(path: string): Promise<T> {
    const hit = this.cache.get(path);
    if (hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(hit.value as T);

    // Очередь: запросы уходят последовательно, не чаще minIntervalMs.
    const task = this.queue.then(async () => {
      const wait = this.last + this.minIntervalMs - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.last = Date.now();
      const res = await this.fetchFn(`${BASE}${path}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Nominatim ${res.status}`);
      const value = (await res.json()) as T;
      this.cache.set(path, { at: Date.now(), value });
      return value;
    });
    this.queue = task.catch(() => undefined);
    return task;
  }
}
