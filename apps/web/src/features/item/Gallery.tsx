'use client';

import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { Dialog as D } from 'radix-ui';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { IconButton } from '@/components/ui/IconButton';
import { CategoryIcon } from '@/lib/categoryIcons';
import { cld } from '@/lib/cloudinary';
import { cn } from '@/lib/cn';

export type GalleryPhoto = { id: string; url: string; width: number | null; height: number | null };

const sized = cld;

/**
 * Галерея карточки (TASKS 7.1): свайп (scroll-snap), стрелки, клавиатура,
 * миниатюры и полноэкранный просмотр. Без фото — крупная иконка категории.
 */
export function Gallery({
  photos,
  title,
  categoryIcon,
}: {
  photos: GalleryPhoto[];
  title: string;
  categoryIcon: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);

  const go = useCallback(
    (i: number) => {
      const n = (i + photos.length) % photos.length;
      track.current?.children[n]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'start',
      });
      setIndex(n);
    },
    [photos.length],
  );

  // Текущее фото по положению прокрутки — работает и при свайпе пальцем.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(index + 1);
    if (e.key === 'ArrowLeft') go(index - 1);
  };

  if (photos.length === 0) {
    return (
      <div className="grid aspect-[4/3] place-items-center rounded-[var(--radius-card)] bg-surface-2 text-accent-text sm:aspect-[16/10]">
        <CategoryIcon name={categoryIcon} size={120} strokeWidth={0.75} aria-hidden />
        <span className="sr-only">Фото пока нет</span>
      </div>
    );
  }

  return (
    <section aria-roledescription="галерея" aria-label={`Фото: ${title}`} className="grid gap-3">
      <div className="group relative" onKeyDown={onKey}>
        <div
          ref={track}
          style={{ viewTransitionName: 'item-photo' }}
          tabIndex={0}
          aria-label={`Фото ${index + 1} из ${photos.length}. Стрелки влево и вправо листают`}
          className="flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto rounded-[var(--radius-card)] bg-surface-2 [scrollbar-width:none] sm:aspect-[16/10]"
        >
          {photos.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- Cloudinary отдаёт нужный размер
            <img
              key={p.id}
              src={sized(p.url, 1200)}
              srcSet={`${sized(p.url, 640)} 640w, ${sized(p.url, 1200)} 1200w`}
              sizes="(min-width: 1024px) 60vw, 100vw"
              alt={`${title}, фото ${i + 1}`}
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : undefined}
              className="size-full shrink-0 snap-start object-cover"
            />
          ))}
        </div>
        {photos.length > 1 && (
          <>
            <IconButton
              label="Предыдущее фото"
              variant="secondary"
              onClick={() => go(index - 1)}
              className="absolute top-1/2 left-3 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-md:hidden"
            >
              <ChevronLeft size={20} aria-hidden />
            </IconButton>
            <IconButton
              label="Следующее фото"
              variant="secondary"
              onClick={() => go(index + 1)}
              className="absolute top-1/2 right-3 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-md:hidden"
            >
              <ChevronRight size={20} aria-hidden />
            </IconButton>
            <span className="absolute bottom-3 left-3 rounded-full bg-text/80 px-2.5 py-1 font-mono text-xs text-bg">
              {index + 1} / {photos.length}
            </span>
          </>
        )}
        <IconButton
          label="Открыть на весь экран"
          variant="secondary"
          onClick={() => setFull(true)}
          className="absolute right-3 bottom-3"
        >
          <Expand size={18} aria-hidden />
        </IconButton>
      </div>

      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Миниатюры">
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Фото ${i + 1}`}
              onClick={() => go(i)}
              className={cn(
                'size-16 shrink-0 overflow-hidden rounded-[12px] border-2 transition-colors sm:size-20',
                i === index ? 'border-accent' : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- миниатюра Cloudinary */}
              <img src={sized(p.url, 160)} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}

      <D.Root open={full} onOpenChange={setFull}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-[rgb(10_10_12/0.92)]" />
          <D.Content
            onKeyDown={onKey}
            className="fixed inset-0 z-50 grid place-items-center p-4 outline-none"
            aria-describedby={undefined}
          >
            <D.Title className="sr-only">{title}</D.Title>
            {/* eslint-disable-next-line @next/next/no-img-element -- полноразмерное фото */}
            <img
              src={sized(photos[index]!.url, 2000)}
              alt={`${title}, фото ${index + 1}`}
              className="max-h-[88dvh] max-w-full rounded-[16px] object-contain"
            />
            <D.Close asChild>
              <IconButton label="Закрыть" variant="secondary" className="absolute top-4 right-4">
                <X size={20} aria-hidden />
              </IconButton>
            </D.Close>
            {photos.length > 1 && (
              <div className="absolute bottom-6 flex items-center gap-3">
                <IconButton
                  label="Предыдущее фото"
                  variant="secondary"
                  onClick={() => go(index - 1)}
                >
                  <ChevronLeft size={20} aria-hidden />
                </IconButton>
                <span className="font-mono text-sm text-white">
                  {index + 1} / {photos.length}
                </span>
                <IconButton
                  label="Следующее фото"
                  variant="secondary"
                  onClick={() => go(index + 1)}
                >
                  <ChevronRight size={20} aria-hidden />
                </IconButton>
              </div>
            )}
          </D.Content>
        </D.Portal>
      </D.Root>
    </section>
  );
}
