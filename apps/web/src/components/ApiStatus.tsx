'use client';

import { API_PREFIX, healthResponseSchema, type HealthResponse } from '@sharethings/shared';
import { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

type State = { kind: 'loading' } | { kind: 'ok'; data: HealthResponse } | { kind: 'offline' };

/** Служебный индикатор этапа 1: отвечает ли API и база. */
export function ApiStatus() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${API_URL}${API_PREFIX}/health`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((json: { data: unknown }) =>
        setState({ kind: 'ok', data: healthResponseSchema.parse(json.data) }),
      )
      .catch(() => {
        if (!ctrl.signal.aborted) setState({ kind: 'offline' });
      });
    return () => ctrl.abort();
  }, []);

  const rows: [string, string, boolean | null][] =
    state.kind === 'ok'
      ? [
          ['API', 'работает', true],
          ['База', state.data.db === 'up' ? 'подключена' : 'недоступна', state.data.db === 'up'],
        ]
      : state.kind === 'offline'
        ? [
            ['API', 'не отвечает', false],
            ['База', 'нет данных', null],
          ]
        : [
            ['API', 'проверяю…', null],
            ['База', 'проверяю…', null],
          ];

  return (
    <dl className="grid gap-2 font-mono text-sm" aria-live="polite">
      {rows.map(([name, value, ok]) => (
        <div key={name} className="flex items-center justify-between gap-6">
          <dt className="text-muted">{name}</dt>
          <dd className={ok === true ? 'text-signal' : ok === false ? 'text-danger' : 'text-muted'}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
