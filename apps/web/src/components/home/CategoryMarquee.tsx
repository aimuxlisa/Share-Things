import Link from 'next/link';
import { categoryIcon } from '@/lib/categoryIcons';

export type MarqueeCategory = { slug: string; nameRu: string; icon: string; itemsCount: number };

/**
 * Бегущая строка категорий (TASKS 18.1). Чистый CSS: список повторён дважды и сдвигается
 * на половину ширины. Наведение ставит на паузу; при reduced-motion строка стоит и листается.
 */
export function CategoryMarquee({ categories }: { categories: MarqueeCategory[] }) {
  if (categories.length === 0) return null;
  const row = (hidden: boolean) =>
    categories.map((c) => {
      const Icon = categoryIcon(c.icon);
      return (
        <li key={`${hidden ? 'b' : 'a'}-${c.slug}`} aria-hidden={hidden || undefined}>
          <Link
            href={`/catalog?category=${c.slug}`}
            tabIndex={hidden ? -1 : undefined}
            className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 whitespace-nowrap transition-colors hover:bg-surface-2"
          >
            <Icon size={18} aria-hidden className="text-accent-text" />
            <span className="font-medium">{c.nameRu}</span>
            <span className="font-mono text-sm text-muted">{c.itemsCount}</span>
          </Link>
        </li>
      );
    });

  return (
    <nav aria-label="Категории" className="marquee overflow-x-auto">
      <ul className="marquee-track flex w-max gap-3 py-1">
        {row(false)}
        {row(true)}
      </ul>
    </nav>
  );
}
