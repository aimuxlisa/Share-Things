import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Доступность ключевых страниц дизайн-системы в обеих темах (TASKS 2.9, AC-13).
// Запускается в итоговом тестировании (этап 20, D-20).
const PAGES = ['/', '/ui', '/ui/prototypes', '/nonexistent-page'];
const THEMES = ['light', 'dark'] as const;

for (const theme of THEMES) {
  for (const path of PAGES) {
    test(`axe: ${path} (${theme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
      ).toEqual([]);
    });
  }
}

test('reduced-motion отключает анимации', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const duration = await page.evaluate(
    () => getComputedStyle(document.querySelector('h1')!).transitionDuration,
  );
  expect(parseFloat(duration)).toBeLessThan(0.001);
});
