import type { BookingStatus } from '@sharethings/shared';

type Person = { id: string; name: string; avatarUrl: string | null };
type BookingRef = { id: string; number: string; status: BookingStatus };

/** apps/api/src/modules/chat/service.ts → MessageDto. */
export type Message = {
  id: string;
  conversationId: string;
  senderId: string | null;
  text: string;
  attachments: string[];
  isSystem: boolean;
  flagged: boolean;
  createdAt: string;
};

export type ConversationRow = {
  id: string;
  counterpart: Person | null;
  item: { id: string; title: string; photoUrl: string | null } | null;
  booking: BookingRef | null;
  last: Message | null;
  unread: number;
  lastMessageAt: string;
};

export type Thread = {
  id: string;
  me: string;
  counterpart: Person | null;
  counterpartReadAt: string | null;
  item: { id: string; title: string } | null;
  booking: BookingRef | null;
  contactsOpen: boolean;
  hasMore: boolean;
  messages: Message[];
};
