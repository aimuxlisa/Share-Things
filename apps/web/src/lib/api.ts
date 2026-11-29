'use client';

import { API_PREFIX } from '@sharethings/shared';

/** Пусто — запросы идут на этот же сайт и проксируются на API (D-33). */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, string[] | undefined>,
  ) {
    super(message);
  }
}

/** Access-токен живёт только в памяти вкладки (D-04), refresh — в httpOnly cookie. */
let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const getAccessToken = () => accessToken;

/** Одновременные обновления сессии объединяются в один запрос. */
let refreshing: Promise<string | null> | null = null;

export function refreshSession(): Promise<string | null> {
  refreshing ??= fetch(`${API_URL}${API_PREFIX}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Requested-With': 'sharethings' },
  })
    .then(async (r) => {
      if (!r.ok) return null;
      const { data } = (await r.json()) as { data: { accessToken: string } };
      accessToken = data.accessToken;
      return accessToken;
    })
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type Options = Omit<RequestInit, 'body'> & { body?: unknown };

/** Запрос к API: JSON, cookie, токен; при 401 один раз обновляет сессию и повторяет. */
export async function api<T>(path: string, { body, headers, ...init }: Options = {}): Promise<T> {
  const send = () =>
    fetch(`${API_URL}${API_PREFIX}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        'X-Requested-With': 'sharethings',
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let res = await send();
  if (res.status === 401 && accessToken && (await refreshSession())) res = await send();
  if (res.status === 204) return undefined as T;

  const json = (await res.json().catch(() => ({}))) as {
    data?: T;
    error?: { code: string; message: string; details?: Record<string, string[]> };
  };
  if (!res.ok || json.error) {
    throw new ApiError(
      res.status,
      json.error?.code ?? 'NETWORK',
      json.error?.message ?? 'Сервер недоступен, попробуйте позже',
      json.error?.details,
    );
  }
  return json.data as T;
}
