'use client';

import { Rotate3d } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Display';

// Загрузчик glTF и three.js — только по нажатию (TASKS 18.3, 19.1).
const ModelCanvas = dynamic(() => import('./ModelCanvas'), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

/** 3D/360°-превью вещи (TASKS 18.4): вращение пальцем или мышью, зум колесом и щипком. */
export function ModelPreview({ url, title }: { url: string; title: string }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="secondary" className="justify-self-start" onClick={() => setOpen(true)}>
        <Rotate3d size={18} aria-hidden /> Посмотреть в 3D
      </Button>
    );
  }
  return (
    <figure className="grid gap-2">
      <div className="aspect-[4/3] overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2">
        <ModelCanvas url={url} />
      </div>
      <figcaption className="text-sm text-muted">
        {title}: вращайте мышью или пальцем, колесо и щипок — зум.
      </figcaption>
    </figure>
  );
}
