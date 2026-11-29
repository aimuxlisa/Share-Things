'use client';

import { useLocalList } from '@/lib/localList';

/** Минимум данных, чтобы показать вещь в списке сравнения без запроса. */
export type CompareEntry = { id: string; title: string };

export const COMPARE_MAX = 3;

/** Сравнение до 3 вещей (TASKS 6.7), хранится в браузере. */
export function useCompare() {
  const l = useLocalList<CompareEntry>('st:compare:v1', COMPARE_MAX);
  return { ...l, max: COMPARE_MAX, full: l.list.length >= COMPARE_MAX };
}
