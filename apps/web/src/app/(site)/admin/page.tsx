'use client';

import { ShieldOff } from 'lucide-react';
import { EmptyState } from '@/components/ui/Display';
import { AdminPanel } from '@/features/admin/AdminPanel';
import { RequireAuth } from '@/features/auth/RequireAuth';

/** Админ-панель (этап 17). Права проверяет API; здесь — только понятное сообщение. */
export default function AdminPage() {
  return (
    <RequireAuth>
      {(me) =>
        me.role === 'admin' ? (
          <div className="mx-auto w-full max-w-6xl px-4">
            <AdminPanel />
          </div>
        ) : (
          <div className="py-16">
            <EmptyState
              icon={<ShieldOff size={26} aria-hidden />}
              title="Нет доступа"
              text="Раздел только для администраторов."
            />
          </div>
        )
      }
    </RequireAuth>
  );
}
