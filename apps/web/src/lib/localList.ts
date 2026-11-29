'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Список в localStorage с подпиской: изменения видны во всех компонентах
 * и в других вкладках (событие storage). Используется для сравнения и «Недавно смотрели».
 */
const EVENT = 'st:local-list';
const EMPTY: never[] = [];
const cache = new Map<string, { raw: string | null; value: unknown[] }>();

function read<T>(key: string): T[] {
  const raw = localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T[]; // стабильная ссылка для useSyncExternalStore
  let value: T[] = [];
  try {
    value = raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    localStorage.removeItem(key);
  }
  cache.set(key, { raw, value });
  return value;
}

function subscribe(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function useLocalList<T extends { id: string }>(key: string, max: number) {
  const list = useSyncExternalStore(
    subscribe,
    () => read<T>(key),
    () => EMPTY as T[],
  );

  const write = useCallback(
    (next: T[]) => {
      localStorage.setItem(key, JSON.stringify(next.slice(0, max)));
      window.dispatchEvent(new Event(EVENT));
    },
    [key, max],
  );

  return {
    list,
    has: (id: string) => list.some((x) => x.id === id),
    /** Добавить в начало; если уже есть — поднять наверх. */
    push: (item: T) => write([item, ...read<T>(key).filter((x) => x.id !== item.id)]),
    remove: (id: string) => write(read<T>(key).filter((x) => x.id !== id)),
    clear: () => write([]),
  };
}
