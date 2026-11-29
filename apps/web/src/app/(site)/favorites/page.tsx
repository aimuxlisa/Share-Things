'use client';

import { Heart } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ItemCard, type ItemCardData } from '@/components/composite/ItemCard';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Display';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { useFavorites } from '@/features/favorites/FavoritesProvider';
import { api } from '@/lib/api';

export default function FavoritesPage() {
  return <RequireAuth>{() => <Favorites />}</RequireAuth>;
}

/** Избранное (TASKS 6.6). Снятое сердечко сразу убирает карточку со страницы. */
function Favorites() {
  const { isFavorite } = useFavorites();
  const [items, setItems] = useState<ItemCardData[] | null>(null);

  useEffect(() => {
    api<ItemCardData[]>('/favorites')
      .then(setItems)
      .catch(() => setItems([]));
  }, []);

  if (!items) return <Skeleton className="my-10 h-96 w-full" />;
  const visible = items.filter((i) => isFavorite(i.id));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 py-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Избранное</h1>
      {visible.length === 0 ? (
        <EmptyState
          icon={<Heart size={26} aria-hidden />}
          title="Пока пусто"
          text="Нажмите на сердечко на карточке — вещь сохранится здесь."
          action={
            <Button asChild>
              <Link href="/catalog">В каталог</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((i) => (
            <ItemCard key={i.id} item={i} />
          ))}
        </div>
      )}
    </div>
  );
}
