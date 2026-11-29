import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/Display';
import { CatalogScreen } from '@/features/catalog/CatalogScreen';

export const metadata: Metadata = {
  title: 'Каталог',
  description: 'Аренда вещей у людей рядом: инструменты, туризм, техника, спорт и многое другое.',
};

export default function CatalogPage() {
  // useSearchParams внутри требует Suspense при статической сборке.
  return (
    <Suspense fallback={<Skeleton className="my-10 h-[70vh] w-full" />}>
      <CatalogScreen />
    </Suspense>
  );
}
