import { describe, expect, it } from 'vitest';
import { activeFilterCount, filtersToApi, filtersToSearch, parseFilters } from './params';

describe('фильтры каталога в URL', () => {
  it('разбор и обратная сборка без потерь', () => {
    const qs =
      'q=палатка&category=travel&priceMax=800&from=2026-12-20&to=2026-12-23&instant=1&sort=price_asc&view=map';
    const f = parseFilters(new URLSearchParams(qs));
    expect(f).toMatchObject({
      q: 'палатка',
      category: 'travel',
      priceMax: 800,
      from: '2026-12-20',
      instant: true,
      sort: 'price_asc',
      view: 'map',
    });
    expect(parseFilters(new URLSearchParams(filtersToSearch(f)))).toEqual(f);
  });

  it('мусор в URL игнорируется', () => {
    const f = parseFilters(new URLSearchParams('priceMin=abc&sort=evil&from=12.12.2026&lat=41'));
    expect(f.priceMin).toBeUndefined();
    expect(f.sort).toBe('relevance');
    expect(f.from).toBeUndefined();
    expect(f.lat).toBeUndefined(); // без lng точка не принимается
  });

  it('в API цены уходят копейками', () => {
    const api = new URLSearchParams(
      filtersToApi(parseFilters(new URLSearchParams('priceMin=300&priceMax=1500'))),
    );
    expect(api.get('priceMin')).toBe('30000');
    expect(api.get('priceMax')).toBe('150000');
  });

  it('значения по умолчанию не попадают в адрес', () => {
    expect(filtersToSearch({ sort: 'relevance', view: 'list' })).toBe('');
  });

  it('счётчик активных фильтров', () => {
    expect(activeFilterCount(parseFilters(new URLSearchParams('q=x&category=a&instant=1')))).toBe(
      2,
    );
  });
});
