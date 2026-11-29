/** Статусы брони (SPEC § 4.2). Переходы — этап 8. */
export const BOOKING_STATUSES = [
  'pending',
  'approved',
  'paid',
  'handed_over',
  'returned',
  'completed',
  'rejected',
  'cancelled',
  'expired',
  'disputed',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Подпись и тон бейджа для интерфейса. */
export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; tone: 'neutral' | 'accent' | 'signal' | 'danger' | 'solid' }
> = {
  pending: { label: 'Ждёт ответа', tone: 'accent' },
  approved: { label: 'Подтверждена', tone: 'accent' },
  paid: { label: 'Оплачена', tone: 'signal' },
  handed_over: { label: 'Вещь у арендатора', tone: 'solid' },
  returned: { label: 'Возвращена', tone: 'neutral' },
  completed: { label: 'Завершена', tone: 'neutral' },
  rejected: { label: 'Отклонена', tone: 'danger' },
  cancelled: { label: 'Отменена', tone: 'danger' },
  expired: { label: 'Истекла', tone: 'neutral' },
  disputed: { label: 'Спор', tone: 'danger' },
};
