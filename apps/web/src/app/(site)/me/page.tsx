'use client';

import { RequireAuth } from '@/features/auth/RequireAuth';
import { RenterCabinet } from '@/features/cabinet/RenterCabinet';

/** Вкладка «Мои аренды» в нижней панели (TASKS 15.1). */
export default function MePage() {
  return (
    <RequireAuth>
      {() => (
        <div className="mx-auto w-full max-w-5xl px-4">
          <RenterCabinet />
        </div>
      )}
    </RequireAuth>
  );
}
