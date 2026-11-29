'use client';

import { useLocalList } from '@/lib/localList';

/** Хватает, чтобы нарисовать ItemCard без запроса к API. */
export type RecentEntry = {
  id: string;
  title: string;
  area: string;
  pricePerDay: number;
  deposit: number;
  rating: number;
  reviews: number;
  photoUrl?: string;
  categoryIcon?: string;
};

/** «Недавно смотрели» (TASKS 6.8): 12 последних карточек, по которым кликнули. */
export function useRecent() {
  return useLocalList<RecentEntry>('st:recent:v1', 12);
}
