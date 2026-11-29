import type { createItemSchema } from '@sharethings/shared';
import type { z } from 'zod';

/** Значения формы мастера (как их принимает createItemSchema). Деньги — копейки. */
export type ItemFormInput = z.input<typeof createItemSchema>;
export type ItemFormOutput = z.output<typeof createItemSchema>;

export type Category = {
  id: string;
  slug: string;
  nameRu: string;
  icon: string;
  itemsCount: number;
};

/** Ответ GET /items/:id (apps/api/src/modules/items/mappers.ts → toItemDetail). */
export type ItemDetail = {
  id: string;
  title: string;
  description: string;
  condition: 'new' | 'like_new' | 'good' | 'fair';
  status: 'draft' | 'active' | 'paused' | 'blocked';
  pricePerHour: number | null;
  pricePerDay: number;
  weekDiscountPct: number;
  monthDiscountPct: number;
  deposit: number;
  minDays: number;
  maxDays: number;
  instantBook: boolean;
  rules: string | null;
  areaLabel: string;
  approx: { lat: number; lng: number };
  ratingAvg: number;
  ratingCount: number;
  viewsCount: number;
  createdAt: string;
  owner: {
    id: string;
    name: string;
    avatarUrl: string | null;
    ratingAvg: number;
    ratingCount: number;
    dealsCount: number;
    trustScore: number;
    responseMinutesMedian: number | null;
    verified: ('email' | 'telegram' | 'phone')[];
  };
  category: { id: string; slug: string; nameRu: string; icon: string };
  photos: { id: string; url: string; width: number | null; height: number | null }[];
  /** glTF-модель для 3D-превью (TASKS 18.4). */
  model3dUrl: string | null;
  isOwner: boolean;
  edit: {
    categoryId: string;
    deposit: number | null;
    estimatedValue: number;
    lat: number;
    lng: number;
    address: string | null;
    photos: { url: string; publicId?: string; width?: number; height?: number }[];
    blocks: { start: string; end: string; note?: string }[];
  } | null;
};

/** Элемент GET /items/mine. */
export type MyItem = {
  id: string;
  title: string;
  area: string;
  pricePerDay: number;
  deposit: number;
  rating: number;
  reviews: number;
  photoUrl?: string;
  categoryIcon: string;
  instantBook: boolean;
  status: ItemDetail['status'];
  activeBookings: number;
  boostedUntil: string | null;
};
