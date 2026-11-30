import { cn } from '@/lib/cn';

/** Слово под маской — HeroMotion поднимает его снизу. */
function Word({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className="inline-block overflow-hidden pb-[0.06em] align-bottom">
      <span className={cn('hero-word inline-block', className)}>{children}</span>
    </span>
  );
}

/** Фирменный заголовок «Бери, а не покупай» с розовой плашкой. */
export function PosterTitle({
  as: Tag = 'h1',
  className,
}: {
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
}) {
  return (
    <Tag
      className={cn(
        'font-display leading-[0.92] font-extrabold tracking-[-0.03em] uppercase',
        className,
      )}
    >
      <Word>Бери,</Word>{' '}
      <span className="hero-plate inline-block -rotate-1 rounded-[0.16em] bg-accent px-[0.1em] text-on-accent">
        а не
      </span>{' '}
      <Word>покупай</Word>
    </Tag>
  );
}
