import { cn } from '@/lib/cn';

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
      Бери,{' '}
      <span className="inline-block -rotate-1 rounded-[0.16em] bg-accent px-[0.1em] text-on-accent">
        а не
      </span>{' '}
      покупай
    </Tag>
  );
}
