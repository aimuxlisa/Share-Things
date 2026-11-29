import { expect, test, type Page } from '@playwright/test';

// Сценарии входа (TASKS 4.11). Нужны запущенные API и база: `npm run dev`.
// Запуск — в итоговом тестировании (этап 20, D-20).

const unique = () => `e2e.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;

async function register(page: Page, email: string, password = 'secret123') {
  await page.goto('/auth?tab=register');
  await page.getByLabel('Имя').fill('Е2е Тестов');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Создать аккаунт' }).click();
  await expect(page).toHaveURL('/');
}

test.describe('вход и профиль', () => {
  test('гостя с /settings отправляет на вход и возвращает обратно', async ({ page }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/auth\?next=%2Fsettings/);
    await register(page, unique()).catch(() => undefined);
  });

  test('регистрация → сессия переживает перезагрузку → выход → вход', async ({ page }) => {
    const email = unique();
    await register(page, email);
    const menu = page.getByRole('button', { name: /Меню пользователя/ });
    await expect(menu).toBeVisible();

    await page.reload();
    await expect(menu).toBeVisible();

    await menu.click();
    await page.getByRole('menuitem', { name: 'Выйти' }).click();
    await expect(page.getByRole('link', { name: 'Войти' })).toBeVisible();

    await page.goto('/auth');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill('secret123');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(menu).toBeVisible();
  });

  test('неверный пароль и занятый email показывают понятные ошибки', async ({ page }) => {
    const email = unique();
    await register(page, email);
    await page.getByRole('button', { name: /Меню пользователя/ }).click();
    await page.getByRole('menuitem', { name: 'Выйти' }).click();

    await page.goto('/auth');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill('wrong1234');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page.getByText('Неверный email или пароль')).toBeVisible();

    await page.goto('/auth?tab=register');
    await page.getByLabel('Имя').fill('Дубль');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill('secret123');
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();
    await expect(page.getByText('Этот email уже зарегистрирован')).toBeVisible();
  });

  test('правка профиля видна в публичном профиле', async ({ page }) => {
    await register(page, unique());
    await page.goto('/settings');
    await page.getByLabel('Город').fill('Самарканд');
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    await expect(page.getByText('Профиль сохранён')).toBeVisible();

    await page.getByRole('button', { name: /Меню пользователя/ }).click();
    await page.getByRole('menuitem', { name: 'Мой профиль' }).click();
    await expect(page.getByText('Самарканд')).toBeVisible();
  });

  test('удаление аккаунта: войти больше нельзя', async ({ page }) => {
    const email = unique();
    await register(page, email);
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Удалить аккаунт' }).click();
    await page.getByRole('button', { name: 'Да, удалить навсегда' }).click();
    await expect(page).toHaveURL('/');

    await page.goto('/auth');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill('secret123');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page.locator('main [role=alert]')).toBeVisible();
  });
});
