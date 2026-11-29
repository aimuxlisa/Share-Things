import { describe, expect, it } from 'vitest';
import { formatMoney } from './money';

// Intl вставляет неразрывные пробелы (U+00A0, U+202F); для сравнения приводим к обычным.
const NBSP = new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g');
const plain = (s: string) => s.replace(NBSP, ' ');

describe('formatMoney', () => {
  it('целые сумы', () => {
    expect(plain(formatMoney(150000))).toBe('1 500 сум');
  });

  it('тийины округляются до сума', () => {
    expect(plain(formatMoney(12345))).toBe('123 сум');
  });

  it('ноль', () => {
    expect(plain(formatMoney(0))).toBe('0 сум');
  });

  it('отклоняет дробные копейки', () => {
    expect(() => formatMoney(10.5)).toThrow(TypeError);
  });
});
