'use client';

import { RequireAuth } from '@/features/auth/RequireAuth';
import { OwnerCabinet } from '@/features/cabinet/OwnerCabinet';

/** Кабинет владельца: обзор, график, заявки (TASKS 15.2–15.4). */
export default function OwnerPage() {
  return (
    <RequireAuth>
      {() => (
        <div className="mx-auto w-full max-w-5xl px-4">
          <OwnerCabinet />
        </div>
      )}
    </RequireAuth>
  );
}
