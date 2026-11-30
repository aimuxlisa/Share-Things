'use client';

import { ITEM_SORT_LABEL, ITEM_SORTS, pluralRu } from '@sharethings/shared';
import {
  List,
  Map as MapIcon,
  PackageSearch,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import { ItemCard, type ItemCardData } from '@/components/composite/ItemCard';
import { Button } from '@/components/ui/Button';
import { DialogClose, Sheet } from '@/components/ui/Dialog';
import { Badge, EmptyState, Skeleton } from '@/components/ui/Display';
import { Select } from '@/components/ui/Select';
import { useCategories } from '@/features/items/useCategories';
import { useRecent } from '@/features/recent/useRecent';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { MapPoint } from './CatalogMap';
import { FiltersPanel } from './FiltersPanel';
import {
  activeFilterCount,
  filtersToApi,
  filtersToSearch,
  parseFilters,
  type CatalogFilters,
} from './params';

type AiFilters = {
  query?: string;
  categorySlug?: string;
  priceMax?: number;
  from?: string;
  to?: string;
  explanation: string;
};

const CatalogMap = dynamic(() => import('./CatalogMap'), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

type Card = ItemCardData & { categoryIcon: string };
type Page = { total: number; nextCursor: string | null; items: Card[] };
type Result = { key: string; total: number; next: string | null; items: Card[]; error?: string };

const dateRu = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/** Адрес, который каталог уже запросил у роутера, но ещё не получил в searchParams. */
const pending: { qs: string | null } = { qs: null };

/** Каталог (TASKS 6.2–6.4): фильтры в URL, бесконечная прокрутка, список и карта. */
export function CatalogScreen() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => parseFilters(new URLSearchParams(sp.toString())), [sp]);
  useEffect(() => {
    pending.qs = null;
  }, [sp]);
  const categories = useCategories();
  const recent = useRecent();
  const isMap = filters.view === 'map';

  const [bbox, setBbox] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const update = useCallback(
    (patch: Partial<CatalogFilters>) => {
      // Берём последний запрошенный адрес, а не рендер: router.replace применяется не сразу,
      // и быстрый второй клик иначе вернул бы снятый фильтр.
      const current = parseFilters(new URLSearchParams(pending.qs ?? sp.toString()));
      const qs = filtersToSearch({ ...current, ...patch });
      pending.qs = qs;
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, sp],
  );

  // На карте ищем по видимой области, в списке — по фильтрам.
  const queryKey = filtersToApi(filters, isMap && bbox ? { bbox, limit: '30' } : { limit: '24' });
  const [result, setResult] = useState<Result | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const loading = result?.key !== queryKey;

  useEffect(() => {
    if (isMap && !bbox) return; // ждём первую область карты
    let alive = true;
    api<Page>(`/items?${queryKey}`)
      .then((p) => {
        if (alive) setResult({ key: queryKey, total: p.total, next: p.nextCursor, items: p.items });
      })
      .catch(() => {
        if (alive) {
          setResult({
            key: queryKey,
            total: 0,
            next: null,
            items: [],
            error: 'Не удалось загрузить',
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [queryKey, isMap, bbox]);

  const loadMore = useCallback(async () => {
    if (!result?.next || loadingMore || loading) return;
    setLoadingMore(true);
    try {
      const p = await api<Page>(`/items?${queryKey}&cursor=${result.next}`);
      setResult((r) =>
        r && r.key === queryKey ? { ...r, next: p.nextCursor, items: [...r.items, ...p.items] } : r,
      );
    } finally {
      setLoadingMore(false);
    }
  }, [result, loadingMore, loading, queryKey]);

  // Бесконечная прокрутка: подгружаем, когда низ списка близко.
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && void loadMore(), {
      rootMargin: '600px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore]);

  // Точки карты: те же фильтры в видимой области.
  const mapKey = isMap && bbox ? filtersToApi(filters, { bbox }) : null;
  const [points, setPoints] = useState<{ key: string; points: MapPoint[] } | null>(null);
  useEffect(() => {
    if (!mapKey) return;
    let alive = true;
    api<{ points: MapPoint[] }>(`/items/map?${mapKey}`)
      .then((d) => alive && setPoints({ key: mapKey, points: d.points }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [mapKey]);

  const count = activeFilterCount(filters);
  const chips = activeChips(filters, categories, update);
  const reset = () => update({ ...EMPTY, q: filters.q, sort: filters.sort, view: filters.view });

  const [aiNote, setAiNote] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);

  /** TASKS 14.2: фраза из 3+ слов разбирается ИИ в фильтры; при сбое — обычный поиск. */
  const onSearch = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const raw = new FormData(e.currentTarget).get('q');
    const q = typeof raw === 'string' ? raw.trim() : '';
    setAiNote(null);
    if (q.split(/\s+/).length < 3) return update({ q: q || undefined });
    setParsing(true);
    try {
      const f = await api<AiFilters>('/ai/search', { method: 'POST', body: { q } });
      update({
        ...EMPTY,
        sort: filters.sort,
        view: filters.view,
        q: f.query,
        category: f.categorySlug,
        priceMax: f.priceMax,
        from: f.from,
        to: f.to,
      });
      setAiNote(f.explanation);
    } catch {
      update({ q });
    } finally {
      setParsing(false);
    }
  };

  const panel = (
    <FiltersPanel filters={filters} categories={categories} onChange={update} onReset={reset} />
  );

  const list = (
    <>
      {result?.error && !loading ? (
        <EmptyState icon={<PackageSearch size={26} aria-hidden />} title={result.error} />
      ) : loading && !result?.items.length ? (
        <CardsSkeleton />
      ) : result && result.items.length === 0 ? (
        <EmptyState
          icon={<PackageSearch size={26} aria-hidden />}
          title="Ничего не нашлось"
          text="Попробуйте убрать часть фильтров или поискать другими словами."
          action={
            count > 0 || filters.q ? (
              <Button size="sm" onClick={() => update({ ...EMPTY, view: filters.view })}>
                Сбросить поиск
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div
          className={cn(
            'grid gap-4 transition-opacity sm:grid-cols-2',
            isMap ? 'xl:grid-cols-2' : 'xl:grid-cols-3 2xl:grid-cols-4',
            loading && 'opacity-60',
          )}
          aria-busy={loading}
        >
          {result?.items.map((item, i) => (
            <div
              key={item.id}
              onMouseEnter={() => setActiveId(item.id)}
              onMouseLeave={() => setActiveId(null)}
              className="card-in grid"
              style={{ '--i': i % 12 } as CSSProperties}
            >
              <ItemCard item={item} />
            </div>
          ))}
        </div>
      )}
      <div ref={sentinel} aria-hidden className="h-px" />
      {loadingMore && <CardsSkeleton count={2} />}
    </>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 py-8">
      <header className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Каталог</h1>
        <form onSubmit={onSearch} role="search" className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Что ищем</span>
            <Search
              size={18}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              key={filters.q ?? ''}
              name="q"
              type="search"
              defaultValue={filters.q}
              placeholder="Что ищете?"
              className="h-12 w-full rounded-full border border-line bg-surface pr-4 pl-11 text-[15px] placeholder:text-muted focus-visible:border-accent"
            />
          </label>
          <Button type="submit" size="lg" className="h-12 shrink-0" disabled={parsing}>
            {parsing ? 'Разбираю…' : 'Найти'}
          </Button>
        </form>
        {aiNote && (
          <p className="flex items-start gap-2 text-sm text-muted" aria-live="polite">
            <Sparkles size={16} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
            {aiNote}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Sheet
            title="Фильтры"
            className="lg:hidden"
            trigger={
              <Button variant="secondary" size="sm" className="lg:hidden">
                <SlidersHorizontal size={16} aria-hidden /> Фильтры
                {count > 0 && <Badge tone="solid">{count}</Badge>}
              </Button>
            }
          >
            {panel}
            <DialogClose asChild>
              <Button size="lg" className="sticky bottom-0 w-full">
                {loading
                  ? 'Ищем…'
                  : `Показать ${result?.total ?? 0} ${pluralRu(result?.total ?? 0, ['вещь', 'вещи', 'вещей'])}`}
              </Button>
            </DialogClose>
          </Sheet>
          {chips}
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <Select
              className="h-9 w-auto min-w-0 flex-1 truncate rounded-full py-0 text-sm whitespace-nowrap sm:flex-none"
              aria-label="Сортировка"
              value={filters.sort}
              onValueChange={(v) => update({ sort: v as CatalogFilters['sort'] })}
              options={ITEM_SORTS.filter((s) => s !== 'distance' || filters.lat !== undefined).map(
                (s) => ({ value: s, label: ITEM_SORT_LABEL[s] }),
              )}
            />
            <div
              role="radiogroup"
              aria-label="Вид"
              className="inline-flex shrink-0 rounded-full border border-line bg-surface p-1"
            >
              {(
                [
                  ['list', 'Список', List],
                  ['map', 'Карта', MapIcon],
                ] as const
              ).map(([v, label, Icon]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={filters.view === v}
                  onClick={() => update({ view: v })}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-sm font-medium',
                    filters.view === v ? 'bg-text text-bg' : 'text-muted hover:text-text',
                  )}
                >
                  <Icon size={15} aria-hidden />
                  <span className="sr-only sm:not-sr-only">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="text-sm text-muted" aria-live="polite">
          {loading
            ? 'Ищем…'
            : `${result?.total ?? 0} ${pluralRu(result?.total ?? 0, ['вещь', 'вещи', 'вещей'])}${isMap ? ' в этой области' : ''}`}
        </p>
      </header>

      <div
        className={cn(
          'grid grid-cols-[minmax(0,1fr)] gap-8',
          isMap
            ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]'
            : 'lg:grid-cols-[260px_minmax(0,1fr)]',
        )}
      >
        {!isMap && (
          <aside aria-label="Фильтры" className="hidden lg:block">
            <div className="sticky top-24">{panel}</div>
          </aside>
        )}

        <section
          aria-label="Результаты"
          className="grid grid-cols-[minmax(0,1fr)] content-start gap-4"
        >
          {list}
        </section>

        {isMap && (
          <div className="order-first h-[60dvh] overflow-hidden rounded-[var(--radius-card)] border border-line lg:sticky lg:top-24 lg:order-none lg:h-[calc(100dvh-8rem)]">
            <CatalogMap
              points={points?.points ?? []}
              activeId={activeId}
              onBounds={setBbox}
              onSelect={(id) => router.push(`/items/${id}`)}
            />
          </div>
        )}
      </div>

      {!isMap && recent.list.length > 0 && (
        <section aria-labelledby="recent" className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className="flex items-center justify-between">
            <h2 id="recent" className="font-display text-2xl font-bold">
              Недавно смотрели
            </h2>
            <Button variant="ghost" size="sm" onClick={recent.clear}>
              Очистить
            </Button>
          </div>
          <div className="grid auto-cols-[minmax(260px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-2">
            {recent.list.slice(0, 8).map((r) => (
              <ItemCard key={r.id} item={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const EMPTY: Partial<CatalogFilters> = {
  q: undefined,
  category: undefined,
  priceMin: undefined,
  priceMax: undefined,
  from: undefined,
  to: undefined,
  rating: undefined,
  instant: undefined,
  lat: undefined,
  lng: undefined,
  radiusKm: undefined,
  sort: 'relevance',
};

/** Чипы выбранных фильтров с крестиком (TASKS 6.3). */
function activeChips(
  f: CatalogFilters,
  categories: { slug: string; nameRu: string }[],
  update: (p: Partial<CatalogFilters>) => void,
) {
  const items: [string, Partial<CatalogFilters>][] = [];
  if (f.q) items.push([`«${f.q}»`, { q: undefined }]);
  if (f.category) {
    items.push([
      categories.find((c) => c.slug === f.category)?.nameRu ?? f.category,
      { category: undefined },
    ]);
  }
  if (f.priceMin !== undefined || f.priceMax !== undefined) {
    const label =
      f.priceMin !== undefined && f.priceMax !== undefined
        ? `${f.priceMin}–${f.priceMax} сум`
        : f.priceMin !== undefined
          ? `от ${f.priceMin} сум`
          : `до ${f.priceMax} сум`;
    items.push([label, { priceMin: undefined, priceMax: undefined }]);
  }
  if (f.from) {
    items.push([
      f.to ? `${dateRu(f.from)} – ${dateRu(f.to)}` : `с ${dateRu(f.from)}`,
      { from: undefined, to: undefined },
    ]);
  }
  if (f.rating) items.push([`★ ${String(f.rating).replace('.', ',')}+`, { rating: undefined }]);
  if (f.instant) items.push(['Мгновенная бронь', { instant: undefined }]);
  if (f.lat !== undefined) {
    items.push([
      `В радиусе ${f.radiusKm ?? 5} км`,
      { lat: undefined, lng: undefined, radiusKm: undefined, sort: 'relevance' },
    ]);
  }
  return items.map(([label, patch]) => (
    <button
      key={label}
      type="button"
      onClick={() => update(patch)}
      className="inline-flex h-9 max-w-full items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-sm font-medium text-accent-text"
      aria-label={`Убрать фильтр ${label}`}
    >
      <span className="truncate">{label}</span>
      <X size={14} aria-hidden />
    </button>
  ));
}

function CardsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3"
        >
          <Skeleton className="aspect-[16/10] rounded-[20px]" />
          <Skeleton className="mx-3 h-5 w-3/4" />
          <Skeleton className="mx-3 h-4 w-1/2" />
          <Skeleton className="mx-3 mb-2 h-6 w-1/3" />
        </div>
      ))}
    </div>
  );
}
