# Деплой ShareThings (TASKS 19.8)

Схема: **БД → Neon**, **API и бот → Render**, **сайт → Vercel**. Сайт проксирует `/api/v1/*` на API
(rewrites в `apps/web/next.config.ts`), поэтому браузер работает с одним доменом и cookie сессии первого уровня.

Порядок важен: сначала база, потом API (ему нужна база), потом сайт (ему нужен адрес API), в конце — бот и вебхуки.

Перед началом проект должен лежать в репозитории GitHub (Render и Vercel берут код оттуда).
Файл `.env` в репозиторий не попадает (`.gitignore`) — все ключи вводятся в панелях сервисов.

---

## 1. База данных — Neon

1. Откройте https://neon.tech → **Sign up** → войдите через GitHub.
2. **Create project**: Name — `sharethings`, Postgres version — последняя, Region — **AWS Europe Central (Frankfurt)** (ближе к Render Frankfurt). **Create project**.
3. На экране проекта нажмите **Connect**. В окне:
   - Branch — `main`, Database — `neondb`, Role — `neondb_owner`;
   - переключатель **Connection pooling** — **выключить** (Prisma нужен прямой адрес для миграций);
   - скопируйте строку вида `postgresql://neondb_owner:…@ep-…eu-central-1.aws.neon.tech/neondb?sslmode=require`.
4. Сохраните её — это `DATABASE_URL` для Render.

Миграции применятся сами при сборке API (шаг 2). Демо-данные (по желанию) — шаг 6.

---

## 2. API — Render

1. Откройте https://render.com → **Get Started** → войдите через GitHub.
2. **New +** → **Web Service** → **Build and deploy from a Git repository** → выберите репозиторий → **Connect**.
3. Заполните:
   - **Name**: `sharethings-api`
   - **Region**: Frankfurt (EU Central)
   - **Branch**: `main`
   - **Root Directory**: пусто (корень репозитория — нужны workspaces)
   - **Runtime**: Node
   - **Build Command**:
     ```
     npm ci --include=dev && npm run db:generate -w @sharethings/api && npm run db:migrate
     ```
   - **Start Command**:
     ```
     npm run start -w @sharethings/api
     ```
   - **Instance Type**: Free
4. Раздел **Environment Variables** → **Add Environment Variable**, по одной:

   | Ключ | Значение |
   |---|---|
   | `NODE_VERSION` | `22.12.0` |
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | строка из Neon (шаг 1.3) |
   | `JWT_ACCESS_SECRET` | случайная строка ≥ 32 символов (см. ниже) |
   | `WEB_URL` | пока `https://example.com`, после шага 3 — адрес Vercel |
   | `PAYMENT_PROVIDER` | `mock` (или `yookassa` после шага 5) |
| `ALLOW_MOCK_PAYMENTS` | `true` — тестовая оплата на демо-сервере |
   | `GEMINI_API_KEY`, `GEMINI_MODEL` | как в локальном `.env` |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | как в локальном `.env` |
   | `GOOGLE_CLIENT_ID` | как в локальном `.env` |
   | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` | как в локальном `.env` (токен — новый, после отзыва старого) |
   | `BOT_API_SECRET` | случайная строка, такая же будет у бота |

   Случайную строку можно получить в PowerShell:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```
5. **Deploy Web Service**. Дождитесь статуса **Live** (5–8 минут). Адрес вида `https://sharethings-api.onrender.com`.
6. Проверка: откройте `https://sharethings-api.onrender.com/api/v1/health` — в ответе должно быть `"status":"ok"` и `"db":"up"`.

> Бесплатный Render засыпает через 15 минут без запросов; первый запрос после сна идёт ~50 секунд.

---

## 3. Сайт — Vercel

1. Откройте https://vercel.com → **Sign Up** → **Continue with GitHub**.
2. **Add New…** → **Project** → у нужного репозитория **Import**.
3. Заполните:
   - **Framework Preset**: Next.js
   - **Root Directory**: **Edit** → выберите `apps/web` → **Continue**
   - **Build and Output Settings**: не трогать
4. **Environment Variables**:

   | Ключ | Значение |
   |---|---|
   | `API_URL` | `https://sharethings-api.onrender.com` (без `/api/v1`) |
   | `NEXT_PUBLIC_SITE_URL` | пока пусто; после деплоя — адрес сайта |
   | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | как в локальном `.env` |
   | `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` | имя бота без `@` |

5. **Deploy**. Адрес вида `https://sharethings-xxx.vercel.app`.
6. Вернитесь в Vercel → проект → **Settings** → **Environment Variables** → задайте `NEXT_PUBLIC_SITE_URL` = этот адрес → **Deployments** → у последнего **⋯** → **Redeploy**.
7. В Render → `sharethings-api` → **Environment** → `WEB_URL` = адрес Vercel → **Save Changes** (API перезапустится).

---

## 4. Google и Telegram-вход на новом домене

**Google** (https://console.cloud.google.com → **APIs & Services** → **Credentials** → ваш OAuth Client ID):
- **Authorized JavaScript origins** → **+ Add URI** → адрес Vercel → **Save**.

**Telegram Login Widget**: в Telegram откройте **@BotFather** → `/setdomain` → выберите бота → отправьте домен Vercel без `https://` (например `sharethings-xxx.vercel.app`).

---

## 5. Платежи — ЮKassa (тестовый магазин)

1. https://yookassa.ru → **Войти** → **Тестовый магазин** (создаётся в разделе **Магазины** → **Добавить магазин** → **Тестовый**).
2. **Интеграция** → **Ключи API** → **Выпустить секретный ключ**. Скопируйте `shopId` и секретный ключ.
3. **Интеграция** → **HTTP-уведомления**:
   - URL: `https://sharethings-api.onrender.com/api/v1/webhooks/yookassa`
     (именно адрес Render, не Vercel: API проверяет, что уведомление пришло с IP ЮKassa);
   - отметьте события `payment.succeeded`, `payment.waiting_for_capture`, `payment.canceled`, `refund.succeeded` → **Сохранить**.
4. В Render → **Environment**: `YOOKASSA_SHOP_ID`, `YOOKASSA_SECRET_KEY`, `PAYMENT_PROVIDER` = `yookassa` → **Save Changes**.
5. Тестовые карты: https://yookassa.ru/developers/payment-acceptance/testing-and-going-live/testing#test-bank-card

---

## 6. Бот — Render (webhook)

1. Render → **New +** → **Web Service** → тот же репозиторий.
2. Заполните:
   - **Name**: `sharethings-bot`, **Region**: Frankfurt
   - **Build Command**: `npm ci --include=dev`
   - **Start Command**: `npm run start -w @sharethings/bot`
   - **Instance Type**: Free
3. **Environment Variables**:

   | Ключ | Значение |
   |---|---|
   | `NODE_VERSION` | `22.12.0` |
   | `TELEGRAM_BOT_TOKEN` | токен бота |
   | `TELEGRAM_WEBHOOK_SECRET` | случайная строка (буквы, цифры, `_`, `-`) |
   | `BOT_WEBHOOK_URL` | `https://sharethings-bot.onrender.com/` |
   | `MINI_APP_URL` | адрес Vercel |
   | `WEB_URL` | адрес Vercel |
   | `BOT_API_URL` | `https://sharethings-api.onrender.com` |
   | `BOT_API_SECRET` | то же значение, что у API |

4. **Deploy Web Service**. Бот при старте сам регистрирует webhook (`setWebhook`). Проверка: напишите боту `/start`.
5. В **@BotFather** → `/mybots` → бот → **Bot Settings** → **Configure Mini App** → **Edit Mini App URL** → адрес Vercel.

---

## 7. Демо-данные (по желанию)

Seed очищает базу. Запуск с вашего компьютера против Neon:

```powershell
$env:DATABASE_URL = "строка из Neon"; npm run db:seed -w @sharethings/api -- --allow-remote
```

На удалённой базе seed не задаёт демо-пароли — входите через Google/Telegram или зарегистрируйтесь.

---

## 8. Мониторинг — Sentry (TASKS 19.7, не подключён в коде)

Ключи `SENTRY_DSN` и `NEXT_PUBLIC_SENTRY_DSN` уже есть в `.env.example`, но SDK пока не установлен.
Логи API — pino в разделе **Logs** на Render, проверка живости — `/api/v1/health`.

---

## Проверка после деплоя

- `https://<vercel>/` открывается, каталог показывает вещи.
- `https://<vercel>/sitemap.xml` и `/robots.txt` отдаются.
- Регистрация и вход работают, cookie `refresh` ставится на домен Vercel.
- Тестовая оплата брони проходит, в ЮKassa видно уведомление со статусом 200.
- Lighthouse (Chrome DevTools → **Lighthouse** → Mobile → **Analyze page load**) ≥ 90 по всем категориям.
