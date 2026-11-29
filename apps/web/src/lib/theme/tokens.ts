/** Копия значений из styles/tokens.css для тестов контраста (тест сверяет оба источника). */
export const THEME_TOKENS = {
  light: {
    bg: '#f7f4f1',
    surface: '#ffffff',
    'surface-2': '#efeae6',
    line: '#e2dcd7',
    text: '#141317',
    'text-2': '#5e5a63',
    accent: '#ff5fa2',
    'on-accent': '#141317',
    'accent-text': '#b8125a',
    'accent-soft': '#ffe3ef',
    signal: '#3f7a00',
    'signal-fill': '#d7ff3a',
    'on-signal': '#141317',
    danger: '#c62a1e',
    focus: '#141317',
  },
  dark: {
    bg: '#0d0d10',
    surface: '#16161b',
    'surface-2': '#1f1f26',
    line: '#2b2b34',
    text: '#f4f2f5',
    'text-2': '#a7a3ae',
    accent: '#ff6fab',
    'on-accent': '#141317',
    'accent-text': '#ff8dbe',
    'accent-soft': '#3a1626',
    signal: '#d7ff3a',
    'signal-fill': '#d7ff3a',
    'on-signal': '#141317',
    danger: '#ff7a6e',
    focus: '#ffffff',
  },
} as const;

export type ThemeName = keyof typeof THEME_TOKENS;
export type TokenName = keyof (typeof THEME_TOKENS)['light'];

/** Цвет полосы браузера и Telegram под тему. */
export const THEME_COLOR: Record<ThemeName, string> = {
  light: THEME_TOKENS.light.bg,
  dark: THEME_TOKENS.dark.bg,
};
