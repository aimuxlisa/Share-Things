'use client';

import { MessageCircle } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toaster';
import { useAuth } from '@/features/auth/AuthProvider';
import { api, ApiError } from '@/lib/api';

/** Открыть диалог о вещи или о брони (TASKS 11.2). */
export function StartChatButton({
  target,
  label = 'Написать',
  variant = 'secondary',
}: {
  target: { itemId: string } | { bookingId: string };
  label?: string;
  variant?: 'secondary' | 'ghost';
}) {
  const { status } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const [busy, setBusy] = useState(false);

  const open = async () => {
    if (status !== 'authenticated') {
      router.push(`/auth?next=${encodeURIComponent(path)}`);
      return;
    }
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>('/conversations', { method: 'POST', body: target });
      router.push(`/chat/${id}`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Не удалось открыть чат');
      setBusy(false);
    }
  };

  return (
    <Button variant={variant} size="sm" loading={busy} onClick={open}>
      <MessageCircle size={15} aria-hidden /> {label}
    </Button>
  );
}
