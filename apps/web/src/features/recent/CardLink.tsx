'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useRecent, type RecentEntry } from './useRecent';

/** Ссылка-заголовок карточки: запоминает вещь в «Недавно смотрели» при переходе. */
export function CardLink({
  entry,
  className,
  children,
}: {
  entry: RecentEntry;
  className?: string;
  children: ReactNode;
}) {
  const { push } = useRecent();
  return (
    <Link href={`/items/${entry.id}`} className={className} onClick={() => push(entry)}>
      {children}
    </Link>
  );
}
