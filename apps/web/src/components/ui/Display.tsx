import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

/* ---------- Badge ---------- */

const badgeVariants = cva(
  'inline-flex max-w-full items-center gap-1 truncate rounded-full px-2.5 py-1 text-xs font-semibold',
  {
    variants: {
      tone: {
        neutral: 'border border-line bg-surface-2 text-text',
        accent: 'bg-accent-soft text-accent-text',
        signal: 'bg-signal-fill text-on-signal',
        danger: 'border border-line bg-surface text-danger',
        solid: 'bg-text text-bg',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
);

export function Badge({
  tone,
  className,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/* ---------- Avatar ---------- */

/** Инициалы: «Анна Ли» → «АЛ», «a» → «A». Пустое имя → «?». */
export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((p) => Array.from(p)[0]!.toUpperCase())
    .join('');
}

const avatarSize = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg' };

export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name: string;
  src?: string;
  size?: keyof typeof avatarSize;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent-soft font-display font-bold text-accent-text',
        avatarSize[size],
        className,
      )}
    >
      {src ? (
        // Аватары приходят из Cloudinary уже нужного размера (этап 4), next/image не нужен.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="size-full object-cover" />
      ) : (
        <span aria-label={name || 'Пользователь'} role="img">
          {initials(name)}
        </span>
      )}
    </span>
  );
}

/* ---------- Skeleton ---------- */

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('block animate-pulse rounded-[var(--radius-ctl)] bg-surface-2', className)}
    />
  );
}

/* ---------- EmptyState ---------- */

export function EmptyState({
  icon,
  title,
  text,
  action,
  className,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'grid justify-items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-line px-6 py-12 text-center',
        className,
      )}
    >
      <span className="grid size-14 place-items-center rounded-full bg-accent-soft text-accent-text">
        {icon}
      </span>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {text && <p className="max-w-sm text-[15px] text-muted wrap-anywhere">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
