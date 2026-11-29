'use client';

import { LoaderCircle, MapPin, Search } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/Display';
import { api, ApiError } from '@/lib/api';
import type { LatLng } from './LocationMap';

// Leaflet работает только в браузере.
const LocationMap = dynamic(() => import('./LocationMap'), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

type Place = { lat: number; lng: number; label: string; area: string };

export type LocationValue = { lat?: number; lng?: number; address?: string; areaLabel?: string };

/** Точка на карте + поиск адреса через прокси Nominatim (TASKS 5.4). */
export function LocationPicker({
  value,
  onChange,
}: {
  value: LocationValue;
  onChange: (v: Required<Pick<LocationValue, 'lat' | 'lng'>> & LocationValue) => void;
}) {
  const point = value.lat != null && value.lng != null ? { lat: value.lat, lng: value.lng } : null;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Текст, подставленный выбором подсказки, не должен запускать новый поиск.
  const picked = useRef<string | null>(null);

  // Поиск с задержкой 500 мс: Nominatim разрешает 1 запрос в секунду.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3 || q === picked.current) return;
    const t = setTimeout(async () => {
      setBusy(true);
      setError('');
      try {
        setResults(await api<Place[]>(`/geo/search?q=${encodeURIComponent(q)}`));
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Поиск недоступен');
      } finally {
        setBusy(false);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [query]);

  const pick = async (p: LatLng) => {
    onChange({ ...value, lat: p.lat, lng: p.lng });
    try {
      const place = await api<Place | null>(`/geo/reverse?lat=${p.lat}&lng=${p.lng}`);
      if (place) onChange({ lat: p.lat, lng: p.lng, address: place.label, areaLabel: place.area });
    } catch {
      // Район можно вписать вручную — без геокодера форма продолжает работать.
    }
  };

  return (
    <div className="grid gap-3">
      <div className="relative">
        <label htmlFor="geo-search" className="sr-only">
          Найти адрес
        </label>
        <Search
          size={18}
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <input
          id="geo-search"
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 3) setResults([]);
          }}
          placeholder="Улица и дом или ориентир"
          autoComplete="off"
          className="h-12 w-full rounded-[var(--radius-ctl)] border border-line bg-surface-2 pr-10 pl-11 text-[15px] placeholder:text-muted focus-visible:border-accent"
        />
        {busy && (
          <LoaderCircle
            size={18}
            className="absolute top-1/2 right-4 -translate-y-1/2 animate-spin text-muted"
            aria-label="Поиск"
          />
        )}
        {results.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-[1100] mt-1 overflow-hidden rounded-[var(--radius-ctl)] border border-line bg-surface shadow-[0_16px_40px_-12px_rgb(0_0_0/0.35)]">
            {results.map((r) => (
              <li key={`${r.lat},${r.lng}`}>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ lat: r.lat, lng: r.lng, address: r.label, areaLabel: r.area });
                    setResults([]);
                    picked.current = r.label;
                    setQuery(r.label);
                  }}
                  className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-2"
                >
                  <MapPin size={16} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate">{r.label}</span>
                    <span className="block truncate text-sm text-muted">{r.area}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="h-[360px] overflow-hidden rounded-[var(--radius-card)] border border-line">
        <LocationMap point={point} onPick={pick} />
      </div>
      <p className="text-sm text-muted">
        Нажмите на карту, чтобы поставить точку. Арендаторы увидят только круг 500 м и район, точный
        адрес — после оплаты брони.
      </p>
    </div>
  );
}
