'use client';

import { useParams } from 'next/navigation';
import { ChatThread } from '@/features/chat/ChatThread';

export default function ChatPage() {
  const { id } = useParams<{ id: string }>();
  return <ChatThread key={id} id={id} />;
}
