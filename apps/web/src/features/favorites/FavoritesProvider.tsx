'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { toast } from '@/components/ui/Toaster';
import { useAuth } from '@/features/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';

type Ctx = { isFavorite: (id: string) => boolean; toggle: (id: string) => Promise<void> };

const FavoritesContext = createContext<Ctx | null>(null);

/** id избранного загружаются один раз после входа; сердечки обновляются сразу (TASKS 6.6). */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (status !== 'authenticated') return;
    let alive = true;
    api<string[]>('/favorites/ids')
      .then((list) => alive && setIds(new Set(list)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [status]);

  const toggle = useCallback(
    async (id: string) => {
      if (status !== 'authenticated') {
        router.push(`/auth?next=${encodeURIComponent(path)}`);
        return;
      }
      const was = ids.has(id);
      // Оптимистично: сердечко меняется сразу, при ошибке откатываем.
      setIds((s) => {
        const n = new Set(s);
        if (was) n.delete(id);
        else n.add(id);
        return n;
      });
      try {
        await api(`/favorites/${id}`, { method: was ? 'DELETE' : 'PUT' });
      } catch (e) {
        setIds((s) => {
          const n = new Set(s);
          if (was) n.add(id);
          else n.delete(id);
          return n;
        });
        toast.error(e instanceof ApiError ? e.message : 'Не удалось обновить избранное');
      }
    },
    [ids, status, router, path],
  );

  // Гость видит пустые сердечки, даже если в состоянии остались id прошлого входа.
  const visible = status === 'authenticated' ? ids : null;
  const value = useMemo<Ctx>(
    () => ({ isFavorite: (id) => visible?.has(id) ?? false, toggle }),
    [visible, toggle],
  );
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error('useFavorites вне FavoritesProvider');
  return ctx;
}
