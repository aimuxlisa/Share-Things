import { describe, expect, it, vi } from 'vitest';
import { Nominatim, pickArea, shortLabel } from './nominatim';

describe('pickArea', () => {
  it('район города важнее улицы', () => {
    expect(
      pickArea({ road: 'Амира Темура', city_district: 'Юнусабадский район', city: 'Ташкент' }),
    ).toBe('Юнусабадский');
  });
  it('узбекское «tumani» убирается', () => {
    expect(pickArea({ suburb: "Mirzo Ulug'bek tumani" })).toBe("Mirzo Ulug'bek");
  });
  it('нет района — город', () => {
    expect(pickArea({ city: 'Самарканд' })).toBe('Самарканд');
  });
  it('ничего нет — пусто', () => {
    expect(pickArea({})).toBe('');
  });
});

describe('shortLabel', () => {
  it('улица и дом', () => {
    expect(shortLabel({ road: 'Навои', house_number: '12' }, 'x')).toBe('Навои, 12');
  });
  it('без улицы — первые части display_name', () => {
    expect(shortLabel({}, 'Ташкент, Узбекистан, 100000')).toBe('Ташкент, Узбекистан');
  });
});

describe('Nominatim', () => {
  const row = {
    lat: '41.31',
    lon: '69.28',
    display_name: 'Навои 12, Ташкент',
    address: { road: 'Навои', house_number: '12', city_district: 'Шайхантахурский район' },
  };

  it('кэширует одинаковые запросы и шлёт User-Agent', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify([row])));
    const geo = new Nominatim(fetchFn as unknown as typeof fetch, 0);
    const a = await geo.search('Навои 12');
    const b = await geo.search('Навои 12');
    expect(a).toEqual(b);
    expect(a[0]).toEqual({ lat: 41.31, lng: 69.28, label: 'Навои, 12', area: 'Шайхантахурский' });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const init = (fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>)['User-Agent']).toMatch(/ShareThings/);
  });

  it('выдерживает интервал между запросами', async () => {
    const times: number[] = [];
    const fetchFn = vi.fn(async () => {
      times.push(Date.now());
      return new Response(JSON.stringify(row));
    });
    const geo = new Nominatim(fetchFn as unknown as typeof fetch, 120);
    await Promise.all([geo.reverse(41.3, 69.2), geo.reverse(41.31, 69.21)]);
    expect(times[1]! - times[0]!).toBeGreaterThanOrEqual(110);
  });

  it('ошибка сервиса не ломает следующие запросы', async () => {
    let n = 0;
    const fetchFn = vi.fn(async () =>
      ++n === 1 ? new Response('', { status: 503 }) : new Response(JSON.stringify([row])),
    );
    const geo = new Nominatim(fetchFn as unknown as typeof fetch, 0);
    await expect(geo.search('a')).rejects.toThrow('503');
    await expect(geo.search('b')).resolves.toHaveLength(1);
  });
});
