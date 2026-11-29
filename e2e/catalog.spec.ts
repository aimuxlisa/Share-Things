import { expect, test, type Page } from '@playwright/test';

// Каталог (TASKS 6.9). Нужны `npm run dev` и сиды (80 вещей, 76 активных).
// Запуск — в итоговом тестировании (этап 20, D-20).

const results = (page: Page) => page.getByRole('region', { name: 'Результаты' });

test('поиск с опечаткой и фильтр категории попадают в URL', async ({ page, isMobile }) => {
  test.skip(isMobile, 'на мобильном фильтры в шторке, сценарий проверяется на desktop');
  await page.goto('/catalog');
  await page.getByRole('searchbox').last().fill('палтка');
  await page.getByRole('button', { name: 'Найти' }).click();
  await expect(page).toHaveURL(/q=%D0%BF%D0%B0%D0%BB%D1%82%D0%BA%D0%B0/);
  await expect(results(page).getByText('Палатка Naturehike Cloud Up 3')).toBeVisible();

  await page.getByRole('button', { name: 'Убрать фильтр «палтка»' }).click();
  await page.getByRole('button', { name: 'Туризм и походы' }).click();
  await expect(page).toHaveURL(/category=travel/);
  await expect(page.getByText('6 вещей')).toBeVisible();
});

test('сортировка по цене и бесконечная прокрутка', async ({ page }) => {
  await page.goto('/catalog?sort=price_asc');
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 20000);
    await page.waitForTimeout(800);
  }
  const prices = await results(page)
    .locator('article p.font-mono')
    .evaluateAll((els) => els.map((e) => Number(e.textContent!.replace(/\D/g, ''))));
  expect(prices.length).toBeGreaterThan(24);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
});

test('пустой результат предлагает сбросить поиск', async ({ page }) => {
  await page.goto('/catalog?q=несуществующаявещь');
  await expect(page.getByText('Ничего не нашлось')).toBeVisible();
  await page.getByRole('button', { name: 'Сбросить поиск' }).click();
  await expect(page).toHaveURL('/catalog');
});

test('режим карты показывает точки и считает вещи в области', async ({ page }) => {
  await page.goto('/catalog?view=map');
  await expect(page.locator('.price-pin, .cluster-pin').first()).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(/в этой области/)).toBeVisible();
});

test('подсказки в шапке: стрелка и Enter', async ({ page, isMobile }) => {
  test.skip(isMobile, 'поиск в шапке только на десктопе');
  await page.goto('/');
  const box = page.getByRole('combobox', { name: 'Поиск вещей' });
  await box.fill('перфоратор');
  await expect(page.getByRole('option').first()).toBeVisible();
  await box.press('ArrowDown');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/catalog\?q=/);
});

test('сравнение: до трёх вещей', async ({ page }) => {
  await page.goto('/catalog?category=tools');
  const add = results(page).getByRole('button', { name: 'Добавить к сравнению' });
  await add.nth(0).click({ force: true });
  await add.nth(0).click({ force: true });
  await page.goto('/compare');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByText('Цена за сутки')).toBeVisible();
});
