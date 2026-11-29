import type { BookingStatus, PriceBreakdown } from '@sharethings/shared';

export type PayStatus = 'pending' | 'waiting_capture' | 'succeeded' | 'canceled' | 'refunded';

type Person = { id: string; name: string; avatarUrl: string | null };

/** Ответ GET /bookings и /bookings/:id. */
export type Booking = {
  id: string;
  number: string;
  status: BookingStatus;
  role: 'renter' | 'owner';
  startAt: string;
  endAt: string;
  expiresAt: string | null;
  createdAt: string;
  message: string | null;
  breakdown: PriceBreakdown;
  total: number;
  deposit: number;
  item: { id: string; title: string; photoUrl: string | null };
  renter: Person;
  owner: Person;
  counterpart: Person;
  payment: { rent: PayStatus | null; deposit: PayStatus | null };
  actions: ('approve' | 'reject' | 'cancel')[];
  events?: {
    status: BookingStatus;
    at: string;
    payload: { reason?: string; photos?: string[] } | null;
  }[];
  contact?: { address: string; lat: number; lng: number; phone: string | null } | null;
  protocols?: Protocol[];
  review?: {
    canReview: boolean;
    mine: { rating: number; text: string | null; published: boolean } | null;
    theirs: { rating: number; text: string | null } | null;
    theirsWaiting: boolean;
  };
  dispute?: {
    reason: string;
    status: 'open' | 'resolved';
    resolution: string | null;
    captured: number | null;
  } | null;
};

export type Protocol = {
  kind: 'handover' | 'return';
  photos: string[];
  checklist: { label: string; ok: boolean }[];
  note: string | null;
  confirmedByOwner: boolean;
  confirmedByRenter: boolean;
};

const fmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** «1 апр. – 3 апр.»: даты брони — полночь UTC (D-30). */
export const formatRange = (b: Pick<Booking, 'startAt' | 'endAt'>) =>
  `${fmt.format(new Date(b.startAt))} – ${fmt.format(new Date(b.endAt))}`;
