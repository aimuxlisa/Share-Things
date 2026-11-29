'use client';

import { Heart, Scale } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/cn';
import { toast } from '@/components/ui/Toaster';
import { IconButton } from '@/components/ui/IconButton';
import { useCompare, type CompareEntry } from '@/features/compare/useCompare';
import { useFavorites } from './FavoritesProvider';

/** Сердечко и «Сравнить» поверх фото карточки. */
export function CardActions({ item, className }: { item: CompareEntry; className?: string }) {
  const { isFavorite, toggle } = useFavorites();
  const compare = useCompare();
  const router = useRouter();
  const fav = isFavorite(item.id);
  const inCompare = compare.has(item.id);

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <IconButton
        label={fav ? 'Убрать из избранного' : 'Добавить в избранное'}
        variant="secondary"
        aria-pressed={fav}
        onClick={() => void toggle(item.id)}
      >
        <Heart
          size={18}
          aria-hidden
          className={cn(
            'transition-transform duration-200',
            fav && 'heart-pop scale-110 fill-accent text-accent',
          )}
        />
      </IconButton>
      <IconButton
        label={inCompare ? 'Убрать из сравнения' : 'Добавить к сравнению'}
        variant="secondary"
        aria-pressed={inCompare}
        className={cn(
          'opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100',
          inCompare && 'bg-accent text-on-accent opacity-100 hover:bg-accent',
        )}
        onClick={() => {
          if (inCompare) return compare.remove(item.id);
          if (compare.full) {
            toast.error(`Сравнивать можно до ${compare.max} вещей`);
            return;
          }
          compare.push(item);
          toast.success('Добавлено к сравнению', {
            action: { label: 'Открыть', onClick: () => router.push('/compare') },
          });
        }}
      >
        <Scale size={17} aria-hidden />
      </IconButton>
    </div>
  );
}
