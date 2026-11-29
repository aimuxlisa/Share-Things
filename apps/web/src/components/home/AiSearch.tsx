import { Search, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '../ui/Button';

/**
 * Поиск на естественном языке. Пока отправляет запрос в каталог как текст;
 * разбор запроса Gemini подключается в этапе 14.
 */
export function AiSearch({ className }: { className?: string }) {
  return (
    <form action="/catalog" role="search" className={cn('w-full', className)}>
      <label className="flex h-14 items-center gap-3 rounded-full border border-line bg-surface pr-2 pl-5 transition-colors focus-within:border-accent">
        <Sparkles size={20} className="shrink-0 text-accent-text" aria-hidden />
        <span className="sr-only">Что нужно найти</span>
        <input
          name="q"
          type="search"
          placeholder="Палатка на выходные"
          className="w-0 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
        />
        <Button type="submit" size="sm">
          <Search size={16} aria-hidden /> Найти
        </Button>
      </label>
    </form>
  );
}
