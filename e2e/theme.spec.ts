import { expect, test, type Page } from '@playwright/test';

const BG = { light: 'rgb(247, 244, 241)', dark: 'rgb(13, 13, 16)' };

const bodyBg = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

test.describe('каркас и темы (D-28)', () => {
  test('главная открывается без ошибок в консоли', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Бери');
    await expect(page.getByRole('radiogroup', { name: 'Тема оформления' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('системная тема: следует prefers-color-scheme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(await bodyBg(page)).toBe(BG.dark);

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    expect(await bodyBg(page)).toBe(BG.light);
  });

  test('ручной выбор темы сохраняется после перезагрузки', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.goto('/');

    await page.getByRole('radio', { name: 'Тёмная тема' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.getByRole('radio', { name: 'Тёмная тема' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(await bodyBg(page)).toBe(BG.dark);
    await expect(page.locator('meta[name="theme-color"]').last()).toHaveAttribute(
      'content',
      '#0d0d10',
    );

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);

    await page.getByRole('radio', { name: 'Светлая тема' }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    expect(await bodyBg(page)).toBe(BG.light);
  });

  test('переключатель доступен с клавиатуры', async ({ page, isMobile }) => {
    test.skip(isMobile, 'клавиатура проверяется на десктопе');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.goto('/');
    const dark = page.getByRole('radio', { name: 'Тёмная тема' });
    await dark.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveClass(/dark/);
  });
});
