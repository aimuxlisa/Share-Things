import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// Страницы броней клиентские и личные: заголовок здесь, в поиск не попадают.
export const metadata: Metadata = { title: 'Брони', robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
