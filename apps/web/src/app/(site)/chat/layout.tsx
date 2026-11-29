import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ChatShell } from '@/features/chat/ChatShell';

export const metadata: Metadata = { title: 'Чаты', robots: { index: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <ChatShell>{children}</ChatShell>;
}
