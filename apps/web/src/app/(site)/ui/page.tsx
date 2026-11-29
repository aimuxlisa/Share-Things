import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { UiShowcase } from './UiShowcase';

export const metadata: Metadata = { title: 'Дизайн-система', robots: { index: false } };

/** Витрина компонентов — только в режиме разработки (TASKS 2.7). */
export default function UiPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <UiShowcase />;
}
