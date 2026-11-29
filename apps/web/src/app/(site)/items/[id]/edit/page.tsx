'use client';

import { PackageX } from 'lucide-react';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Display';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { ItemWizard } from '@/features/items/ItemWizard';
import type { ItemDetail, ItemFormInput } from '@/features/items/types';
import { api, ApiError } from '@/lib/api';

/** Карточка из API → значения формы мастера. */
function toForm(i: ItemDetail): Partial<ItemFormInput> {
  const e = i.edit!;
  return {
    title: i.title,
    description: i.description,
    categoryId: e.categoryId,
    condition: i.condition,
    pricePerDay: i.pricePerDay,
    pricePerHour: i.pricePerHour,
    weekDiscountPct: i.weekDiscountPct,
    monthDiscountPct: i.monthDiscountPct,
    deposit: e.deposit,
    estimatedValue: e.estimatedValue,
    minDays: i.minDays,
    maxDays: i.maxDays,
    instantBook: i.instantBook,
    rules: i.rules ?? undefined,
    lat: e.lat,
    lng: e.lng,
    address: e.address ?? undefined,
    areaLabel: i.areaLabel,
    photos: e.photos,
    blocks: e.blocks,
  };
}

export default function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <RequireAuth>{() => <Editor id={id} />}</RequireAuth>;
}

function Editor({ id }: { id: string }) {
  const [item, setItem] = useState<ItemDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<ItemDetail>(`/items/${id}`)
      .then((i) => (i.isOwner && i.edit ? setItem(i) : setError('Это объявление нельзя изменить')))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Не удалось загрузить'));
  }, [id]);

  if (error) {
    return (
      <EmptyState
        className="my-10"
        icon={<PackageX size={26} aria-hidden />}
        title={error}
        action={
          <Button asChild variant="secondary">
            <Link href="/owner/items">К моим объявлениям</Link>
          </Button>
        }
      />
    );
  }
  if (!item) return <Skeleton className="my-10 h-96 w-full" />;
  return <ItemWizard mode="edit" itemId={id} initial={toForm(item)} />;
}
