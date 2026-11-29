'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Category } from './types';

let cache: Promise<Category[]> | null = null;

/** Категории меняются редко — загружаем один раз за сессию вкладки. */
export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    cache ??= api<Category[]>('/categories').catch((e) => {
      cache = null;
      throw e;
    });
    let alive = true;
    cache.then((c) => alive && setCategories(c)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return categories;
}
