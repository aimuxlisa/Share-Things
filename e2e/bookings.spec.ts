import { expect, test, type Page } from '@playwright/test';

// Бронирование (TASKS 8.8): запрос арендатора → подтверждение владельцем.
// Нужны `npm run dev`, сиды и тестовые аккаунты; запуск — в этапе 20 (D-20).
// Вещь владельца madina.ui — без мгновенной брони.

const ITEM = process.env.E2E_REQUEST_ITEM_ID ?? '';

async function login(page: Page, email: string) {
  await page.goto('/auth');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill('secret123');
  await page.getByRole('button', { name: 'Войти' }).last().click();
  await page.waitForURL((u) => !u.pathname.startsWith('/auth'));
}

test('запрос → подтверждение владельцем', async ({ browser }) => {
  test.skip(!ITEM, 'задайте E2E_REQUEST_ITEM_ID');
  const day = 400 + Math.floor(Math.random() * 300);
  const iso = (d: number) =>
    new Date(Date.UTC(2026, 0, 1) + d * 86_400_000).toISOString().slice(0, 10);

  const renter = await (await browser.newContext()).newPage();
  await login(renter, 'test.user@example.com');
  await renter.goto(`/bookings/new?item=${ITEM}&from=${iso(day)}&to=${iso(day + 2)}`);
  await renter.getByRole('button', { name: 'Отправить запрос' }).click();
  await expect(renter).toHaveURL(/\/bookings\/\w+$/);
  await expect(renter.getByRole('timer')).toBeVisible();
  const url = renter.url();

  const owner = await (await browser.newContext()).newPage();
  await login(owner, 'madina.ui@example.com');
  await owner.goto(url);
  await owner.getByRole('button', { name: 'Подтвердить' }).click();
  await expect(owner.getByText('Подтверждена — текущий шаг')).toBeVisible();

  await renter.reload();
  await expect(renter.getByRole('button', { name: 'Отменить бронь' })).toBeVisible();
});
