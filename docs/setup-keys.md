# Ключи внешних сервисов — пошагово

Все сервисы бесплатные. Ключи вписываются в файл `sharethings/.env`: его нет в git, никому его не отправляйте.

Если файла `.env` ещё нет, создайте его из шаблона (PowerShell, в папке `sharethings`):

```powershell
Copy-Item .env.example .env
```

После любого изменения `.env` перезапустите `npm run dev` (Ctrl+C в терминале, затем снова `npm run dev`).

---

## 1. Секрет для токенов входа (2 минуты)

Без него вход работает, но после каждого перезапуска API все выходят из аккаунта.

1. В терминале в папке `sharethings` выполните:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

2. Скопируйте напечатанную строку (64 символа).
3. Откройте `.env` в редакторе и вставьте после `JWT_ACCESS_SECRET=`:

   ```
   JWT_ACCESS_SECRET=сюда_строку_из_терминала
   ```

4. Сохраните файл.

---

## 2. Вход через Google (10 минут)

Нужен **Client ID** типа «Web application».

### 2.1. Проект в Google Cloud

1. Откройте https://console.cloud.google.com и войдите своим Google-аккаунтом.
2. Если попросят — примите условия (галочка «I agree…» → **Agree and continue**).
3. Вверху слева, рядом с логотипом Google Cloud, нажмите на выпадающий список проектов (там написано «Select a project» или имя текущего проекта).
4. В открывшемся окне справа сверху нажмите **New project**.
5. **Project name:** `ShareThings`. Organization оставьте «No organization». Нажмите **Create**.
6. Через 10–20 секунд справа вверху появится уведомление — нажмите в нём **Select project** (или выберите `ShareThings` в списке проектов).

### 2.2. Экран согласия (OAuth consent screen)

1. В поиске сверху наберите `OAuth consent screen` и откройте результат (раздел **Google Auth Platform**).
2. Нажмите **Get started**.
3. **App Information:**
   - App name: `ShareThings`
   - User support email: выберите свой email из списка
   - Нажмите **Next**.
4. **Audience:** выберите **External** → **Next**.
5. **Contact Information:** впишите свой email → **Next**.
6. **Finish:** поставьте галочку согласия с политикой → **Continue** → **Create**.
7. Слева откройте **Audience**. В блоке **Test users** нажмите **+ Add users**, впишите свой Gmail (и Gmail тех, кто будет тестировать) → **Save**.
   Пока приложение в статусе «Testing», войти через Google могут только эти адреса. Для защиты диплома этого достаточно.

### 2.3. Client ID

1. Слева откройте **Clients** → **+ Create client**.
2. **Application type:** `Web application`.
3. **Name:** `ShareThings Web`.
4. В блоке **Authorized JavaScript origins** нажмите **+ Add URI** и впишите:
   ```
   http://localhost:3000
   ```
   Ещё раз **+ Add URI**:
   ```
   http://localhost
   ```
   (Google требует оба варианта для локальной разработки.)
5. **Authorized redirect URIs** оставьте пустым — мы используем всплывающее окно.
6. Нажмите **Create**.
7. Появится окно с **Client ID** вида `1234567890-abc123.apps.googleusercontent.com`. Нажмите значок копирования рядом с ним.
   Client secret нам **не нужен** — его никуда не вписывайте.

### 2.4. Вписать в проект

Откройте `.env` и вставьте один и тот же Client ID в две строки (вторую раскомментируйте — уберите `#` в начале):

```
GOOGLE_CLIENT_ID=1234567890-abc123.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_CLIENT_ID=1234567890-abc123.apps.googleusercontent.com
```

Сохраните, перезапустите `npm run dev`, откройте http://localhost:3000/auth — вместо подсказки появится кнопка «Продолжить с Google».

Когда сайт будет на своём домене (этап 19), добавьте его в **Authorized JavaScript origins** этого же клиента, например `https://sharethings.vercel.app`.

---

## 3. Telegram-бот и вход через Telegram (5 минут + туннель)

### 3.1. Создать бота

1. Откройте Telegram (телефон или компьютер).
2. В поиске найдите **@BotFather** (с синей галочкой) и нажмите **Start** (или «Запустить»).
3. Отправьте команду:
   ```
   /newbot
   ```
4. BotFather спросит имя бота — его увидят пользователи. Отправьте:
   ```
   ShareThings
   ```
5. Затем он спросит username — уникальное имя, обязательно оканчивается на `bot`. Например:
   ```
   sharethings_rent_bot
   ```
   Если занято — придумайте другое (`sharethings_diplom_bot`, `sharethings_uz_bot`…).
6. BotFather пришлёт сообщение с токеном вида `7123456789:AAH...` — это **ключ доступа к боту**. Нажмите на него, чтобы скопировать.
   Никому не показывайте токен. Если он утёк: @BotFather → `/revoke` → выберите бота → получите новый.

### 3.2. Вписать в проект

В `.env`:

```
TELEGRAM_BOT_TOKEN=7123456789:AAH...весь_токен
TELEGRAM_BOT_USERNAME=sharethings_rent_bot
NEXT_PUBLIC_TELEGRAM_BOT_USERNAME=sharethings_rent_bot
```

(username — без `@`.)

Перезапустите `npm run dev`. В терминале у процесса `bot` появится строка «Бот @… запущен». Напишите боту `/start` в Telegram — он ответит приветствием.

### 3.3. Почему кнопка входа через Telegram не работает на localhost

Telegram Login Widget открывается только на домене, который вы сообщили BotFather, а `localhost` Telegram не принимает. Варианты:

**Вариант А — бесплатный туннель Cloudflare (рекомендую для проверки сейчас):**

1. Скачайте `cloudflared` для Windows: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/ → раздел **Windows** → файл `cloudflared-windows-amd64.msi` → установите (Next → Next → Install).
2. Откройте **новый** терминал PowerShell и выполните:
   ```powershell
   cloudflared tunnel --url http://localhost:3000
   ```
3. Через несколько секунд в выводе появится адрес вида `https://random-words-1234.trycloudflare.com`. Скопируйте его.
4. В Telegram у @BotFather отправьте:
   ```
   /setdomain
   ```
   Выберите своего бота из списка кнопок и отправьте домен **без** `https://`, например:
   ```
   random-words-1234.trycloudflare.com
   ```
5. Откройте `https://random-words-1234.trycloudflare.com/auth` — появится кнопка «Log in with Telegram».

Адрес туннеля меняется при каждом запуске `cloudflared` — шаг 4 тогда нужно повторить. Постоянный адрес появится при деплое (этап 19).

**Вариант Б — подождать до этапа 12:** в Telegram Mini App вход работает без виджета и без домена-исключения (через `initData`), а туннель всё равно понадобится только для проверки внутри Telegram.

---

## 4. Cloudinary — фото профиля и вещей (5 минут)

1. Откройте https://cloudinary.com/users/register_free и зарегистрируйтесь (можно через Google).
2. На вопросы анкеты ответьте любыми вариантами (роль — Developer) → **Continue**.
3. Откроется **Dashboard** (или слева значок шестерёнки **Settings** → **API Keys**).
4. Вверху страницы указан **Cloud name** (например `dx1abc2de`) — скопируйте.
5. В разделе **API Keys** нажмите **Generate New API Key** (если ключа ещё нет). Скопируйте **API Key** (цифры) и **API Secret** (нажмите на глаз, чтобы показать).
6. В `.env`:
   ```
   CLOUDINARY_CLOUD_NAME=dx1abc2de
   CLOUDINARY_API_KEY=123456789012345
   CLOUDINARY_API_SECRET=секрет
   ```
7. Перезапустите `npm run dev`. В **Настройки → Сменить фото** загрузка заработает.

---

Остальные ключи (ЮKassa, Gemini, Neon, Sentry) понадобятся в этапах 9, 14 и 19 — инструкции будут добавлены сюда же.

## 5. ЮKassa — тестовый магазин (10 минут, необязательно)

Без ключей оплата уже работает в режиме Mock: вместо страницы ЮKassa открывается тестовая страница сайта с кнопкой «Оплатить». Ключи нужны, чтобы показать на защите настоящую платёжную форму ЮKassa (деньги в тестовом магазине не списываются).

1. Откройте https://yookassa.ru и нажмите **«Подключиться»** (или **«Войти»**, если аккаунт уже есть). Зарегистрируйтесь по email или телефону — для тестового магазина документы и ИП не нужны.
2. В личном кабинете слева вверху откройте список магазинов и нажмите **«Добавить магазин»** → выберите **«Тестовый магазин»**. Название — `ShareThings test`.
3. Перейдите в созданный тестовый магазин. Слева: **«Интеграция» → «Ключи API»**.
4. Скопируйте **shopId** (число вверху страницы).
5. Нажмите **«Выпустить секретный ключ»** → подтвердите. Скопируйте ключ вида `test_...` сразу: второй раз его не покажут.
6. Откройте файл `sharethings/.env` и впишите:
   ```
   PAYMENT_PROVIDER=yookassa
   YOOKASSA_SHOP_ID=скопированный shopId
   YOOKASSA_SECRET_KEY=test_скопированный_ключ
   ```
7. Перезапустите `npm run dev`. В логе API появится строка `Платежи: yookassa`.
8. Оплатите бронь на сайте. На странице ЮKassa введите тестовую карту:
   - номер `5555 5555 5555 4477`, срок — любая будущая дата (например `12/30`), CVC `123`;
   - для «отказа» — карта `5555 5555 5555 4592`.
   После оплаты ЮKassa вернёт вас на страницу брони, и сайт сам перезапросит статус платежа.

**Вебхук (только когда сайт опубликован в интернете, этап 19).** В кабинете ЮKassa: **«Интеграция» → «HTTP-уведомления»** → URL: `https://ваш-api-домен/api/v1/webhooks/yookassa`, отметьте события `payment.succeeded`, `payment.waiting_for_capture`, `payment.canceled`, `refund.succeeded` → **«Сохранить»**. Локально вебхук не нужен.
