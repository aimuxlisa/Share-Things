import { expect, test, type Page } from '@playwright/test';

// Создание и управление объявлением (TASKS 5.8). Нужны `npm run dev` и сиды.
// Запуск — в итоговом тестировании (этап 20, D-20). Геокодер не используется:
// точка ставится кликом по карте, чтобы тест не зависел от Nominatim.

async function registerFresh(page: Page) {
  await page.goto('/auth?tab=register');
  await page.getByLabel('Имя').fill('Владелец Е2е');
  await page.getByLabel('Email').fill(`owner.${Date.now()}@example.com`);
  await page.getByLabel('Пароль').fill('secret123');
  await page.getByRole('button', { name: 'Создать аккаунт' }).click();
  await expect(page).toHaveURL('/');
}

const next = (page: Page) => page.getByRole('button', { name: 'Далее' }).click();

test('мастер: проверка шагов → публикация → снять → удалить', async ({ page }) => {
  await registerFresh(page);
  await page.goto('/items/new');

  await next(page); // фото необязательны (D-34)

  await next(page);
  await expect(page.getByText('Минимум 3 символа')).toBeVisible();
  await page.getByLabel('Название').fill('Шуруповёрт Makita для e2e');
  await page.getByRole('combobox', { name: 'Категория' }).click();
  await page.getByRole('option', { name: 'Инструменты' }).click();
  await page.getByLabel('Описание').fill('Два аккумулятора, зарядка и набор бит в кейсе.');
  await next(page);

  await page.getByLabel('Цена за сутки').fill('300');
  await page.getByLabel('Стоимость вещи').fill('9000');
  await expect(page.locator('aside')).toContainText('залог 2 700 ₽');
  await next(page);

  await page.locator('.location-map').click({ position: { x: 200, y: 150 } });
  await expect(page.locator('.location-map path.leaflet-interactive').first()).toBeVisible();
  await page.getByLabel('Район').fill('Чиланзар');
  await next(page);

  await next(page); // без закрытых дат
  await page.getByRole('button', { name: 'Опубликовать' }).click();

  await expect(page).toHaveURL('/owner/items');
  const row = page.getByRole('listitem').filter({ hasText: 'Шуруповёрт Makita для e2e' });
  await expect(row.getByText('Опубликовано')).toBeVisible();

  await row.getByRole('button', { name: 'Снять' }).click();
  await expect(row.getByText('Снято')).toBeVisible();

  await row.getByRole('button', { name: 'Удалить' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Удалить' }).click();
  await expect(row).toHaveCount(0);
});

test('черновик мастера переживает перезагрузку', async ({ page }) => {
  await registerFresh(page);
  await page.goto('/items/new');
  await next(page);
  await page.getByLabel('Название').fill('Палатка из черновика');
  await page.waitForTimeout(600); // автосохранение раз в 400 мс
  await page.reload();
  await expect(page.getByText('Восстановили незаконченный черновик')).toBeVisible();
  await page.getByRole('button', { name: /Начать заново/ }).click();
  await expect(page.getByText('Восстановили')).toHaveCount(0);
});
