import { z } from 'zod';

/** POST /conversations/:id/messages (TASKS 11.2). Фото — URL после загрузки. */
export const sendMessageSchema = z
  .object({
    text: z.string().trim().max(4000).default(''),
    attachments: z.array(z.string().max(400_000)).max(4).default([]),
  })
  .refine((m) => m.text.length > 0 || m.attachments.length > 0, {
    message: 'Пустое сообщение',
    path: ['text'],
  });

export type SendMessageInput = z.infer<typeof sendMessageSchema>;

/** POST /conversations — диалог о вещи (до брони) или о брони. */
export const startConversationSchema = z.union([
  z.object({ itemId: z.string().min(1).max(64) }),
  z.object({ bookingId: z.string().min(1).max(64) }),
]);
