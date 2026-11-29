import { describe, expect, it } from 'vitest';
import { MockProvider } from './provider';
import { isYooKassaIp } from './router';

// Запуск — в итоговом тестировании (этап 20, D-20).

describe('isYooKassaIp (TASKS 9.4)', () => {
  it('пропускает адреса ЮKassa', () => {
    expect(isYooKassaIp('185.71.76.5')).toBe(true);
    expect(isYooKassaIp('::ffff:77.75.153.100')).toBe(true);
    expect(isYooKassaIp('77.75.156.11')).toBe(true);
    expect(isYooKassaIp('2a02:5180:0:1::1')).toBe(true);
  });

  it('отклоняет остальные', () => {
    expect(isYooKassaIp('185.71.76.40')).toBe(false);
    expect(isYooKassaIp('127.0.0.1')).toBe(false);
    expect(isYooKassaIp(undefined)).toBe(false);
  });
});

describe('MockProvider', () => {
  const create = (p: MockProvider, key: string, capture: boolean) =>
    p.create({
      amount: 1000,
      capture,
      description: 'тест',
      returnUrl: 'http://localhost:3000/x',
      idempotenceKey: key,
      metadata: {},
    });

  it('тот же Idempotence-Key → тот же платёж', async () => {
    const p = new MockProvider('http://localhost:3000');
    const a = await create(p, 'k1', true);
    const b = await create(p, 'k1', true);
    expect(b.id).toBe(a.id);
  });

  it('холд: waiting_for_capture → capture/cancel; повторное завершение ничего не меняет', async () => {
    const p = new MockProvider('http://localhost:3000');
    const hold = await create(p, 'k2', false);
    p.complete(hold.id, true);
    p.complete(hold.id, false);
    expect((await p.get(hold.id)).status).toBe('waiting_for_capture');
    expect((await p.cancel(hold.id)).status).toBe('canceled');
  });
});
