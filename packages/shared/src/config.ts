import { z } from 'zod';

// Сообщения zod по-русски — и в API, и на сайте (оба импортируют shared).
z.config(z.locales.ru());

/** Валюта платформы (D-40): узбекский сум. Суммы хранятся в тийинах (1/100 сума). */
export const CURRENCY = 'UZS' as const;

/** Комиссия платформы в процентах (D-17). */
export const COMMISSION_PERCENT = { free: 10, premium: 5 } as const;

export const API_PREFIX = '/api/v1' as const;
