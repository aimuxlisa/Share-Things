'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Skeleton } from '@/components/ui/Display';
import { useAuth } from './AuthProvider';
import type { Me } from './types';

/** Закрытая страница: гостя отправляет на /auth и возвращает обратно после входа. */
export function RequireAuth({ children }: { children: (user: Me) => ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (status === 'anonymous') router.replace(`/auth?next=${encodeURIComponent(path)}`);
  }, [status, path, router]);

  if (!user) {
    return (
      <div className="grid gap-4 py-10" aria-busy>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  return children(user);
}
