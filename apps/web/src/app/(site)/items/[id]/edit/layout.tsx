import type { Metadata } from 'next';
import type { ReactNode } from 'react';

// Страница клиентская, поэтому заголовок вкладки задаётся здесь.
export const metadata: Metadata = { title: 'Редактирование объявления', robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
