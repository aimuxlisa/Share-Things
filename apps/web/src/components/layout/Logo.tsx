import Link from 'next/link';
import { cn } from '@/lib/cn';

/** Словесный знак: «Share» + розовая плашка «Things», как в постерном заголовке. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="ShareThings — на главную"
      className={cn(
        'inline-flex items-center font-display text-lg font-bold tracking-tight',
        className,
      )}
    >
      Share
      <span className="ml-0.5 inline-block -rotate-2 rounded-md bg-accent px-1.5 text-on-accent">
        Things
      </span>
    </Link>
  );
}
