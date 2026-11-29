'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { CategoryIcon } from '@/lib/categoryIcons';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

type Suggest = {
  titles: string[];
  categories: { slug: string; nameRu: string; icon: string }[];
};
type Option = { label: string; href: string; icon?: string; kind: 'title' | 'category' };

/** Поиск в шапке с подсказками (TASKS 6.5): ARIA-комбобокс, стрелки, Enter, Esc. */
export function HeaderSearch() {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState('');
  const [data, setData] = useState<{ q: string; options: Option[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  // Запрос через 250 мс после остановки ввода.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let alive = true;
    const t = setTimeout(() => {
      api<Suggest>(`/items/suggest?q=${encodeURIComponent(term)}`)
        .then((s) => {
          if (!alive) return;
          setData({
            q: term,
            options: [
              ...s.categories.map((c) => ({
                label: c.nameRu,
                href: `/catalog?category=${c.slug}`,
                icon: c.icon,
                kind: 'category' as const,
              })),
              ...s.titles.map((t) => ({
                label: t,
                href: `/catalog?q=${encodeURIComponent(t)}`,
                kind: 'title' as const,
              })),
            ],
          });
          setActive(-1);
        })
        .catch(() => undefined);
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);

  const options = q.trim().length >= 2 && data ? data.options : [];
  const expanded = open && options.length > 0;

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && options.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === 'ArrowUp' && options.length) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = expanded && active >= 0 ? options[active] : null;
      go(opt ? opt.href : q.trim() ? `/catalog?q=${encodeURIComponent(q.trim())}` : '/catalog');
    }
  };

  return (
    <div role="search" className="relative mx-auto hidden w-full max-w-md md:block">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Поиск вещей
      </label>
      <Search
        size={18}
        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // Задержка, чтобы клик по подсказке успел сработать до закрытия списка.
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
        placeholder="Дрель, палатка, проектор…"
        className="h-11 w-full rounded-full border border-line bg-surface pr-4 pl-11 text-[15px] placeholder:text-muted focus-visible:border-accent"
      />
      {expanded && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Подсказки"
          className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-[var(--radius-ctl)] border border-line bg-surface p-1 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.35)]"
        >
          {options.map((o, i) => (
            <li
              key={`${o.kind}-${o.label}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(o.href)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px]',
                i === active && 'bg-surface-2',
              )}
            >
              {o.kind === 'category' ? (
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text">
                  <CategoryIcon name={o.icon} size={15} aria-hidden />
                </span>
              ) : (
                <Search size={16} className="ml-1.5 shrink-0 text-muted" aria-hidden />
              )}
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.kind === 'category' && <span className="text-sm text-muted">категория</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
