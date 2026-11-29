import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import { THEME_TOKENS, type ThemeName, type TokenName } from './tokens';

const css = readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8');

function cssBlock(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]?.toLowerCase()]),
  );
}

const themes: ThemeName[] = ['light', 'dark'];

// [текст, фон, минимум]: 4.5 — обычный текст, 3 — крупный текст и элементы интерфейса.
const PAIRS: [TokenName, TokenName, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'surface-2', 4.5],
  ['text-2', 'bg', 4.5],
  ['text-2', 'surface', 4.5],
  ['text-2', 'surface-2', 4.5],
  ['on-accent', 'accent', 4.5],
  ['accent-text', 'bg', 4.5],
  ['accent-text', 'surface', 4.5],
  ['text', 'accent-soft', 4.5],
  ['accent-text', 'accent-soft', 4.5],
  ['signal', 'bg', 4.5],
  ['signal', 'surface', 4.5],
  ['on-signal', 'signal-fill', 4.5],
  ['danger', 'bg', 4.5],
  ['danger', 'surface', 4.5],
  ['focus', 'bg', 3],
  ['accent', 'bg', 2], // заливка кнопки отличима от фона; текст на ней проверен выше
];

describe('токены темы', () => {
  it.each([
    ['light', ':root'],
    ['dark', '.dark'],
  ] as const)('%s: tokens.ts совпадает с tokens.css', (theme, selector) => {
    const fromCss = cssBlock(selector);
    for (const [name, value] of Object.entries(THEME_TOKENS[theme])) {
      expect(fromCss[name], `--${name}`).toBe(value);
    }
  });

  for (const theme of themes) {
    it.each(PAIRS)(`${theme}: %s на %s ≥ %d:1`, (fg, bg, min) => {
      const ratio = contrastRatio(THEME_TOKENS[theme][fg], THEME_TOKENS[theme][bg]);
      expect(ratio).toBeGreaterThanOrEqual(min);
    });
  }
});

describe('contrastRatio', () => {
  it('чёрный на белом = 21', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });
  it('одинаковые цвета = 1', () => {
    expect(contrastRatio('#ff5fa2', '#ff5fa2')).toBe(1);
  });
});
