# SPEC — ShareThings

Версия 1.0 · 27.11.2026. Основание: [PRD.md](PRD.md). План работ: [TASKS.md](TASKS.md).

---

## 1. Решения (Decision log)

Новые решения добавлять в конец, номера не менять.

| ID | Решение | Статус |
|---|---|---|
| D-01 | Монорепозиторий npm workspaces: `apps/web`, `apps/api`, `apps/bot`, `packages/shared` | Принято |
| D-02 | Frontend: стек проекта CMS — **Next.js 16 App Router** + React 19 + TypeScript strict + Tailwind 4 + shadcn/ui + Lucide + Zustand + React Hook Form + zod + dnd-kit; одно приложение для сайта и Telegram Mini App (заменяет Vite, см. D-24) | Принято 27.11 |
| D-03 | Backend: Node.js 24 + Express 5 + TypeScript, ORM Prisma 7 (`@prisma/adapter-pg`), PostgreSQL 16 (+ pg_trgm, btree_gist, cube, earthdistance — см. D-26) | Принято 27.11 |
| D-04 | Аутентификация: собственный JWT (access 15 мин в памяти, refresh 30 дней в httpOnly cookie с ротацией) + Google OIDC + Telegram | Принято |
| D-05 | Оплата: ЮKassa, только тестовый магазин; провайдер скрыт за интерфейсом `PaymentProvider` (есть `MockProvider`) | Принято |
| D-06 | ИИ: Gemini API (бесплатный ключ AI Studio), модель `gemini-2.5-flash` (или актуальная flash на момент работы), структурированный JSON-ответ | Принято |
| D-07 | Карты: Leaflet + OpenStreetMap тайлы, геокодер Nominatim (с лимитом 1 запрос/с и кэшем) | Принято |
| D-08 | Файлы: Cloudinary free (подписанная загрузка с клиента) | Принято |
| D-09 | Чат и realtime: Socket.IO | Принято |
| D-10 | Бот: grammY, webhook в проде, long polling локально | Принято |
| D-11 | Стили: Tailwind CSS 4 + собственные токены «Pink Graphite»; Radix-примитивы (shadcn/ui как основа, переоформлены) | Принято |
| D-12 | Анимации: Motion (Framer Motion) для UI, GSAP + ScrollTrigger для лендинга; 3D: React Three Fiber + drei | Принято |
| D-13 | Серверное состояние: TanStack Query; клиентское: Zustand; формы: React Hook Form + zod | Принято |
| D-14 | Тесты: Vitest (unit/integration), Supertest (API), Playwright (e2e), тестовая БД в PGlite (D-27) | Принято |
| D-15 | Хостинг (бесплатный): web — Vercel, api + bot — Render, БД — Neon, Redis не используется (очереди через таблицу + node-cron) | Принято |
| D-16 | Языки: RU основной, UZ, EN (i18next) | Принято |
| D-17 | Комиссия: 10 % Free, 5 % Premium; залог по умолчанию 30 % оценочной стоимости, минимум 0 | Принято |
| D-18 | Все суммы хранятся в минимальных единицах (`bigint`, тийины/копейки), валюта в поле `currency` | Принято |
| D-19 | Работа по этапам: следующий этап — только после подтверждения пользователя | Принято |
| D-20 | После каждого этапа — `npm run check` (lint + typecheck + build). Unit-, e2e- и сложные тесты пишутся по ходу, а запускаются в итоговом тотальном тесте (этап 20) — глобальное правило пользователя от 27.11.2026 | Изменено 27.11 |
| D-21 | Принципы кода: karpathy-guidelines, DRY без преждевременных абстракций, доменная логика — чистые функции в `packages/shared` | Принято |
| D-22 | Валюта: RUB (ЮKassa принимает только рубли). Меняется одной константой `CURRENCY` в `packages/shared` | Принято по умолчанию 27.11, пользователь может изменить |
| D-23 | Город демо-данных: Ташкент (координаты сидов в `prisma/seed.config.ts`) | Принято по умолчанию 27.11, пользователь может изменить |
| D-24 | Почему Next.js вместо Vite: SSR/SSG карточек и каталога даёт SEO и OG без отдельного предрендера; стек совпадает с проектом CMS пользователя. API остаётся отдельным Express-сервисом (требование исходного ТЗ) | Принято 27.11 |
| D-25 | Версии: Node 24, TypeScript 6.0 (TS 7 не поддерживается typescript-eslint 8), Next 16.4, React 19.3, Tailwind 4.3, Express 5.3, Prisma 7.10, grammY 1.48, zod 4, Vitest 5, Playwright 1.65 | Принято 27.11 |
| D-26 | Гео-поиск через расширения `cube` + `earthdistance` вместо PostGIS: работают и на Neon, и в локальной PGlite; точности для радиуса «рядом» достаточно | Принято 27.11 |
| D-27 | Локальная БД без Docker: PGlite (Postgres в WASM) через `@electric-sql/pglite-socket` на порту 5433; прод и общий dev — Neon | Принято 27.11 |
| D-28 | Темы: светлая и тёмная равноправны, по умолчанию — системная; переключатель «Система / Светлая / Тёмная»; без вспышки при загрузке (`next-themes`, класс на `<html>`); контраст проверяется тестом | Принято 27.11 |
| D-29 | Выбор прототипов (2.8): hero B «Бенто-дашборд» (поиск, цифры и категории в одной сетке) и карточка вещи B «Билет» (линия отрыва, цена и залог в корешке). Карточка — компонент `ItemCard`, используется в каталоге, избранном, «похожих» | Принято пользователем 27.11 |
| D-30 | Хранение: даты брони и блокировок — две колонки `startAt`/`endAt` (Prisma не поддерживает range-типы); пересечения запрещает `EXCLUDE ... tsrange(startAt, endAt, '[)')` (tsrange, т. к. Prisma пишет `timestamp` без зоны в UTC). Деньги — `BigInt` в БД, `number` в домене (≤ 100 млн ₽ — в пределах safe integer). Координаты — `lat`/`lng` + GiST по `ll_to_earth` | Принято 27.11 |
| D-31 | Уточнения расчётов: почасовая аренда не дороже суток; промокод-сумма не больше аренды; у пользователя без сделок балл доверия 0 (части «возвраты вовремя» и «без споров» начисляются только при сделках) | Принято 27.11 |
| D-32 | Поиск с опечатками: `word_similarity` (оператор `<%`) с порогом `pg_trgm.word_similarity_threshold = 0.4`; стандартные 0,6 не находят «палтка» → «Палатка» (0,5). Проверено на сидах: палтка, перфаратор, праектор, шурупаверт | Принято 27.11 |
| D-33 | Браузер обращается к API через тот же сайт: Next.js rewrites `/api/v1/*` → Express (`API_URL`). Refresh-cookie становится cookie первого уровня, CORS не нужен; одинаково работает на localhost, в туннеле Cloudflare и на Vercel → Render. Серверный рендер ходит в API напрямую | Принято 27.11 |
| D-34 | Фото объявления необязательны (0–10): без них карточка показывает иконку категории. Иначе этап 5 и весь сценарий нельзя проверить без ключей Cloudinary. Фото принимаются только с URL своего облака Cloudinary; список фото и блокировок при правке заменяется целиком | Принято 27.11 |
| D-35 | Публичная карточка отдаёт координаты, округлённые до 0,005° (≈ 500 м), и район; точный адрес и точка — только владельцу (дальше — арендатору после оплаты, этап 10). Геокодер — прокси к Nominatim в API: очередь ≥ 1,1 с между запросами, кэш 24 ч, User-Agent проекта | Принято 27.11 |
| D-36 | RAG ассистента: поиск выдержек по совпадению основ слов (заголовок раздела весит ×3), без эмбеддингов — база знаний из 3 файлов, эмбеддинги не дают выигрыша и тратят лимит. Модерация чата — только регулярки (без задержки на ИИ), объявлений — регулярки + Gemini | Принято |
| D-37 | Premium: 299 ₽ в месяц и 2 990 ₽ в год (демо-цены, в `PREMIUM_PLANS`). Подписка создаётся в статусе `pending` и включается только после успешной оплаты; карта сохраняется для продления. Cron раз в час продлевает истёкшие подписки по карте; отменённые и подписки без карты истекают. Отмена отключает продление, Premium действует до конца оплаченного периода. Поднятие объявления: сутки выше в выдаче, не чаще раза в 7 дней. Скидка на комиссию считается по тарифу арендатора на момент брони. Telegram Stars (16.7) отложены до этапа Mini App | Принято 29.11 |
| D-38 | 3D без внешних моделей: вещи в hero собраны из примитивов three.js (low-poly, flat shading, цвета из токенов темы) — 0 КБ ассетов вместо glTF с CC0-сайтов (их скачивание требует ручной проверки лицензий и файлов). Для 3D-превью в карточке — демо-модель `public/models/drill.glb` (8 КБ), сгенерированная скриптом `apps/web/scripts/make-demo-model.mjs`. three.js и GSAP грузятся отдельными чанками; 3D-hero только на ширине ≥ 1024 px. Статичный режим: prefers-reduced-motion, класс `lite`, FPS < 30 после секунды прогрева | Принято 29.11 |
| D-39 | Этап 19 без внешних аккаунтов: i18n (19.5) отложен — перевод всего интерфейса на UZ/EN требует текстов от носителя языка, полу-перевод хуже одного языка; Web Push (19.4) и Sentry (19.7) подключаются вместе с деплоем, когда появятся VAPID-ключи и DSN. CSP сайта допускает 'unsafe-inline' для скриптов (инлайн-данные Next и виджеты входа Google/Telegram), внешние источники перечислены явно; frame-ancestors открыт для Telegram (Mini App в web.telegram.org). npm audit: 3 high в CLI Prisma (`effect`, ReDoS в разборе конфига) — не в рантайме, исправление только откатом на Prisma 6, оставлено В проде добавлены 'unsafe-eval' (виджет Telegram вычисляет data-onauth через eval) и адрес socket.io в connect-src | Принято 29.11 |
| D-40 | Валюта — узбекский сум (UZS): суммы в тийинах (1/100), `formatMoney` выводит «68 000 сум». Цены шаблонов сидов заданы в ₽ и переводятся по ≈150 сум/₽ с округлением до 1000. Оплата — mock (ЮKassa из Узбекистана недоступна). Фото демо-вещей — Wikimedia Commons, свободные лицензии (`apps/api/prisma/seed-photos.json`) | Принято 29.11 |
| D-41 | Без Cloudinary (недоступен в регионе) фото хранятся в Postgres: таблица `Upload`, `POST /api/v1/uploads` (JPEG/PNG/WebP до 2 МБ, браузер сжимает до 1600 px), отдача `GET /api/v1/uploads/:id` через прокси сайта. С ключами Cloudinary используется он. Mock-платёж после перезапуска API восстанавливается по записи в базе | Принято 29.11 |
| D-42 | Оплата через Stripe Checkout, как в проекте language-learning: `PAYMENT_PROVIDER=stripe` + `STRIPE_SECRET_KEY`. Валюта UZS в тийинах, залог — холд (`capture_method=manual`), Premium сохраняет карту для автопродления. Статус берётся запросом после возврата со страницы Stripe, вебхук не нужен. Без ключа остаётся mock | Принято 29.11 |

## 2. Архитектура

```
┌──────────────┐   HTTPS/JSON   ┌───────────────┐   Prisma   ┌──────────────┐
│ apps/web     │ ─────────────▶ │ apps/api      │ ─────────▶ │ PostgreSQL   │
│ Next.js 16   │ ◀── Socket.IO ─│ Express       │            │ + trgm, gist │
│ сайт / TMA   │                │ REST + WS     │ ──▶ Gemini API            │
└──────┬───────┘                │               │ ──▶ ЮKassa (test)          │
       │ initData               │               │ ──▶ Cloudinary             │
┌──────▼───────┐  внутр. API    │               │ ──▶ Nominatim              │
│ Telegram     │ ◀───────────── │ notifications │                            │
│ apps/bot     │ ─────────────▶ │ (outbox)      │                            │
└──────────────┘                └───────────────┘
```

### 2.1. Структура репозитория

```
sharethings/
  apps/
    web/src/
      app/            маршруты App Router: (site)/, admin/, layout.tsx, providers.tsx
      app/**/page.tsx экраны: /, catalog, items/[id], items/new, bookings/[id], chat, me, owner, admin, premium, auth
      features/       auth, search, booking, chat, payments, ai, favorites, reviews, telegram
      entities/       item, user, booking (UI-карточки, хуки запросов)
      components/ui/  дизайн-система (Button, Card, Ticket, Calendar, Sheet, ...)
      lib/            api-клиент, i18n, форматтеры
      styles/         tokens.css, globals.css
      three/          3D-сцены (HeroScene, ItemViewer)
    api/src/
      modules/<module>/{router,service,repo,schema}.ts
      lib/            prisma, logger, errors, auth, rateLimit
      jobs/           cron: истечение заявок, напоминания, outbox
      ws/             socket.io
    bot/src/          команды, обработчики callback, отправка уведомлений
  packages/shared/src/
    schemas/          zod-схемы API (общие для web и api)
    domain/           pricing.ts, bookingMachine.ts, rating.ts, availability.ts, moderation.ts
  apps/api/prisma/schema.prisma, seed.ts, prisma.config.ts
  e2e/                Playwright
  docs/               ER, диаграммы, OpenAPI
  .claude/skills/
```

## 3. Модель данных (Prisma, кратко)

| Таблица | Ключевые поля |
|---|---|
| `User` | id, email?, passwordHash?, name, avatarUrl, city, bio, phone?, role(`user/admin`), ratingAvg, ratingCount, dealsCount, responseMinutesMedian, isBlocked, createdAt, deletedAt |
| `AuthIdentity` | id, userId, provider(`password/google/telegram`), providerUserId, unique(provider, providerUserId) |
| `RefreshToken` | id, userId, tokenHash, expiresAt, revokedAt, userAgent |
| `Verification` | userId, type(`email/telegram/phone`), verifiedAt |
| `Category` | id, slug, nameRu/Uz/En, icon, parentId |
| `Item` | id, ownerId, categoryId, title, description, condition, pricePerHour?, pricePerDay, weekDiscount%, monthDiscount%, deposit, estimatedValue, minDays, maxDays, instantBook, rules, location(geography Point), areaLabel, status(`draft/active/paused/blocked`), model3dUrl?, viewsCount, createdAt |
| `ItemPhoto` | id, itemId, url, publicId, position, width, height |
| `ItemBlock` | id, itemId, range(tstzrange) — блокировки владельцем |
| `Booking` | id, itemId, renterId, ownerId, range(tstzrange), status, priceBreakdown(jsonb), total, deposit, commission, promoCodeId?, expiresAt, createdAt; **EXCLUDE USING gist (itemId WITH =, range WITH &&) WHERE status IN (approved, paid, handed_over)** |
| `BookingEvent` | id, bookingId, from, to, actorId, payload, createdAt — история для таймлайна |
| `HandoverProtocol` | id, bookingId, kind(`handover/return`), photos[], checklist(jsonb), note, confirmedByOwnerAt, confirmedByRenterAt, aiDamageReport(jsonb)? |
| `Payment` | id, bookingId? / subscriptionId?, provider, providerPaymentId, kind(`rent/deposit_hold/subscription`), amount, status(`pending/waiting_capture/succeeded/canceled/refunded`), idempotenceKey, raw(jsonb) |
| `Payout` | id, ownerId, bookingId, amount, status(`pending/paid`) — журнал, без реальных выплат |
| `Review` | id, bookingId, authorId, targetUserId, itemId?, role(`renter/owner`), rating 1–5, text, photos[], publishedAt (слепое раскрытие) |
| `Conversation` / `Message` | conversation по bookingId или по itemId до брони; message: senderId, text, attachments, flagged, readAt |
| `Favorite` | userId, itemId |
| `Report` | id, reporterId, targetType, targetId, reason, status |
| `Dispute` | id, bookingId, openedById, reason, status(`open/resolved`), resolution, aiSummary, resolvedById |
| `Notification` | id, userId, type, payload, readAt, channels sent |
| `Outbox` | id, type, payload, attempts, nextAttemptAt, sentAt — надёжная отправка в бот/email |
| `Subscription` | id, userId, plan(`premium_month/premium_year`), status, currentPeriodEnd, paymentMethodId? |
| `PromoCode` | code, percent / amount, validFrom/To, maxUses, used |
| `AiUsage` | userId, date, count — дневные лимиты |
| `Badge` / `UserBadge` | геймификация |
| `AuditLog` | adminId, action, target, payload |

Индексы: GIST по `Item.location`, GIN trgm по `Item.title`, btree по `Item(categoryId, status)`, `Booking(renterId)`, `Booking(ownerId)`.

## 4. Доменная логика (`packages/shared/domain`, чистые функции, 100 % unit)

### 4.1. Расчёт цены `calculatePrice(item, range, plan, promo?)`
1. Длительность: < 24 ч и есть `pricePerHour` → часы × цена за час (округление вверх до часа); иначе дни = ceil(часы / 24).
2. База = дни × `pricePerDay`. Скидка ≥ 7 дней — `weekDiscount`, ≥ 28 — `monthDiscount` (берётся наибольшая).
3. Промокод применяется к аренде после скидки.
4. Комиссия = round(аренда × (Premium арендатора? 5 % : 10 %)) — платит арендатор (сервисный сбор).
5. Залог = `item.deposit` (если не задан — 30 % `estimatedValue`).
6. Итог к оплате = аренда + комиссия; залог — отдельный холд.
Возвращает разбивку `{ units, unitType, base, discount, promo, rent, commission, deposit, total }`. Все суммы — целые.

### 4.2. Машина состояний брони
| Из | Событие | В | Кто |
|---|---|---|---|
| — | create | `pending` (или `approved` при instantBook) | арендатор |
| pending | approve / reject / timeout 24 ч / cancel | approved / rejected / expired / cancelled | владелец / владелец / система / арендатор |
| approved | pay succeeded / timeout 2 ч / cancel | paid / expired / cancelled | система / система / любая сторона |
| paid | handover confirmed by both | handed_over | обе стороны |
| paid | cancel | cancelled (возврат по правилам) | любая сторона |
| handed_over | return confirmed by both | returned | обе стороны |
| handed_over / returned | open dispute | disputed | любая сторона |
| returned | no damage → release hold | completed | система / владелец |
| disputed | resolve (capture part/all/none) | completed | админ |

Каждый переход — одна транзакция: проверка разрешения, запись `BookingEvent`, запись в `Outbox`. Недопустимый переход → 409.

### 4.3. Доступность
Свободно, если нет пересечения с `ItemBlock` и бронями в статусах approved/paid/handed_over; `pending` не блокирует, но показывается как «есть запрос». Окончательная гарантия — exclusion constraint в БД.

### 4.4. Рейтинг доверия
`trust = 0.5·avgRating/5 + 0.2·min(deals,50)/50 + 0.2·onTimeReturnRate + 0.1·(1 − disputeRate)` → 0–100. Показывается как число и уровень (Новичок / Надёжный / Супер-хост).

### 4.5. Модерация чата
До статуса `paid` регулярные выражения маскируют телефоны, email, ссылки, @username; сообщение помечается `flagged`, пользователь видит предупреждение.

## 5. API (REST, префикс `/api/v1`)

Ответы: `{ data }` или `{ error: { code, message, details } }`. Валидация — zod из `packages/shared`. Пагинация курсорная.

| Модуль | Эндпоинты |
|---|---|
| auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/google`, `POST /auth/telegram` (initData или widget), `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/link/:provider`, `GET /auth/me` |
| users | `GET /users/:id`, `PATCH /users/me`, `DELETE /users/me`, `GET /users/me/stats` |
| categories | `GET /categories` |
| items | `GET /items` (q, category, priceMin/Max, from, to, lat, lng, radius, rating, instant, sort, cursor), `GET /items/:id`, `POST /items`, `PATCH /items/:id`, `DELETE /items/:id`, `POST /items/:id/photos/sign`, `PUT /items/:id/blocks`, `GET /items/:id/availability?month=`, `GET /items/:id/similar` |
| pricing | `POST /pricing/quote` |
| bookings | `POST /bookings`, `GET /bookings?role=renter/owner&status=`, `GET /bookings/:id`, `POST /bookings/:id/{approve,reject,cancel}`, `POST /bookings/:id/protocol/{handover,return}`, `POST /bookings/:id/protocol/:kind/confirm`, `POST /bookings/:id/dispute` |
| payments | `POST /payments/booking/:id`, `POST /payments/subscription`, `POST /webhooks/yookassa`, `GET /payments/me` |
| reviews | `POST /bookings/:id/review`, `GET /users/:id/reviews`, `GET /items/:id/reviews` |
| chat | `GET /conversations`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages`; WS события `message:new`, `message:read`, `typing`, `booking:updated`, `notification:new` |
| favorites | `GET/POST/DELETE /favorites/:itemId` |
| compare | клиентский (localStorage, до 3) |
| ai | `POST /ai/search`, `POST /ai/describe`, `POST /ai/price`, `POST /ai/assistant`, `POST /ai/damage-check/:bookingId` |
| reports | `POST /reports` |
| notifications | `GET /notifications`, `POST /notifications/read` |
| premium | `GET /plans`, `GET /subscription/me`, `POST /subscription/cancel` |
| promo | `POST /promo/validate` |
| admin | `GET /admin/stats`, `GET/PATCH /admin/items`, `GET/PATCH /admin/users`, `GET/PATCH /admin/reports`, `GET/PATCH /admin/disputes`, CRUD `/admin/categories`, `/admin/promo`, `GET /admin/audit` |
| internal | `GET /health` |

OpenAPI генерируется из zod (`zod-to-openapi`), Swagger UI на `/api/docs` (только dev).

## 6. Аутентификация

- **Пароль:** bcrypt (cost 12), блокировка после 10 неудач за 15 мин.
- **Google:** клиент получает credential (GIS One Tap / кнопка), сервер проверяет через `google-auth-library` (`aud` = наш client ID), находит/создаёт `AuthIdentity`.
- **Telegram Mini App:** сервер проверяет подпись `initData` (HMAC-SHA256, ключ `WebAppData` + bot token), `auth_date` не старше 24 ч.
- **Telegram Login Widget** на сайте: проверка `hash` (SHA256 от bot token).
- **Связка аккаунтов:** только для залогиненного пользователя через `/auth/link/:provider`; автоматическое слияние по email только при подтверждённом email у Google.
- **Токены:** access (15 мин) в памяти клиента, refresh в cookie `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth`; ротация с обнаружением повторного использования (reuse → отзыв всех).

## 7. Платежи ЮKassa (test)

- Аренда: платёж с `capture: true` на `total`.
- Залог: отдельный платёж с `capture: false` (холд до 7 дней в тестовом режиме; если аренда длиннее — холд оформляется перед выдачей).
- Итог: `capture` полностью/частично (ущерб) или `cancel` холда.
- Подписка: первый платёж с `save_payment_method: true`, продление cron'ом по сохранённому методу.
- Вебхук: принимать только с IP ЮKassa, затем **перезапросить статус платежа через API** (не доверять телу), обработка идемпотентна по `providerPaymentId` + статус.
- Заголовок `Idempotence-Key` = UUID на каждую операцию, хранится в `Payment`.
- `MockProvider` для тестов и офлайн-демо.

## 8. ИИ (Gemini)

| Функция | Вход | Выход (JSON-схема) | Запасной вариант |
|---|---|---|---|
| search | текст запроса, город | `{ query, categorySlug?, priceMax?, from?, to?, radiusKm?, explanation }` | обычный полнотекстовый поиск |
| describe | до 4 фото + 3–5 слов | `{ title, description, categorySlug, condition, tags[] }` | пустая форма |
| price | категория, состояние, оценочная стоимость + 10 похожих из БД | `{ min, max, recommended, reasoning }` | медиана похожих |
| assistant | вопрос + выдержки FAQ/правил (RAG по `knowledge/*.md`, эмбеддинги `text-embedding-004`, косинус в памяти или pgvector) | текст + ссылки на разделы | «не знаю, вот поддержка» |
| moderation | текст объявления/сообщения | `{ allowed, reasons[] }` | регулярки |
| damageCheck | фото выдачи и возврата | `{ changes:[{area, severity, note}], confidence }` | решение людей |
| disputeSummary | чат, протоколы, события | `{ summary, timeline[], suggestedResolution }` | ручной разбор |

Правила: ключ только на сервере; таймаут 15 с; лимит `AiUsage`; кэш по хэшу входа 24 ч; промпты в `apps/api/src/modules/ai/prompts/`; ответы проверяются zod, при ошибке — fallback. ИИ никогда не принимает решение о деньгах — только подсказывает.

## 9. Telegram

- **Mini App:** `@twa-dev/sdk` (или `@telegram-apps/sdk-react`). При старте: `ready()`, `expand()`, цвета из `themeParams` смешиваются с токенами Pink Graphite, `MainButton` = главное действие экрана, `BackButton` = назад по роутеру, `HapticFeedback` на подтверждениях. 3D выключается при `platform` = android и низкой производительности.
- **Бот (grammY):** команды `/start` (приветствие + кнопка Mini App, deep-link `startapp=item_<id>` / `booking_<id>`), `/my` (активные брони), `/help`; inline-кнопки `approve:<id>` / `reject:<id>` (проверка, что нажал владелец); уведомления из `Outbox`; inline-режим поиска вещей (P1).
- Сообщения бота оформлены «билетом аренды»: картинка-OG (генерируется `@vercel/og` / satori) + текст.

## 10. Frontend

### 10.1. Маршруты
`/` · `/catalog` · `/map` · `/items/:id` · `/items/new` · `/items/:id/edit` · `/bookings/:id` · `/chat` · `/chat/:id` · `/me` (арендатор) · `/owner` (кабинет владельца: обзор, вещи, заявки, календарь, доходы) · `/favorites` · `/compare` · `/premium` · `/u/:id` · `/settings` · `/auth` · `/admin/*` · `/legal/*` · 404.

### 10.2. Дизайн-токены «Pink Graphite» (`apps/web/src/styles/tokens.css`)

Две равноправные темы (D-28). Ориентиры: Linear и Vercel (графит, тонкие линии вместо теней), Airbnb (тёплая светлая тема, крупные фото), Stripe (чёткая иерархия цифр), Arc (смелый акцент). Главное правило: **розовый — это заливка, а текст на розовом всегда графитовый** в обеих темах; так акцент выглядит одинаково ярко и читается.

| Токен | Светлая «Молоко» | Тёмная «Графит» | Назначение |
|---|---|---|---|
| `--bg` | `#F7F4F1` | `#0D0D10` | фон страницы |
| `--surface` | `#FFFFFF` | `#16161B` | карточки |
| `--surface-2` | `#EFEAE6` | `#1F1F26` | поля ввода, вложенные блоки |
| `--line` | `#E2DCD7` | `#2B2B34` | границы 1 px |
| `--text` | `#141317` | `#F4F2F5` | основной текст |
| `--text-2` | `#5E5A63` | `#A7A3AE` | второстепенный текст |
| `--accent` | `#FF5FA2` | `#FF6FAB` | заливка кнопок, выделение |
| `--on-accent` | `#141317` | `#141317` | текст на акценте |
| `--accent-text` | `#B8125A` | `#FF8DBE` | ссылки и розовый текст |
| `--accent-soft` | `#FFE3EF` | `#3A1626` | фон бейджей, выделение дат |
| `--signal` | `#3F7A00` (текст) / `#D7FF3A` (заливка) | `#D7FF3A` | «свободно», успех |
| `--danger` | `#C62A1E` | `#FF7A6E` | ошибки |
| `--focus` | `#141317` + `--accent` ореол | `#FFFFFF` + `--accent` ореол | фокус-кольцо |

Общие: `--radius-card: 28px; --radius-ctl: 14px; --radius-pill: 999px;` шрифты `--font-display: Unbounded`, `--font-body: Inter`, `--font-mono: JetBrains Mono` (через `next/font`, кириллица включена); `--ease-out: cubic-bezier(.2,.8,.2,1); --dur-1: 150ms; --dur-2: 250ms; --dur-3: 450ms`.

Поведение тем:
- Переключатель с тремя состояниями (Система / Светлая / Тёмная), выбор хранится в `localStorage`, системная тема отслеживается вживую.
- Смена темы анимируется через View Transitions (круг из точки клика); при `prefers-reduced-motion` — мгновенно.
- `color-scheme` и `<meta name="theme-color">` меняются вместе с темой (полоса браузера и Telegram).
- В Mini App тема берётся из Telegram (`colorScheme`), переключатель скрыт.
- Изображения не инвертируются; иллюстрации и 3D-свет имеют варианты под тему.
- Grain 3 % только в тёмной теме, в светлой — 1,5 %.

Контраст каждой пары «текст/фон» ≥ 4,5:1 (крупный текст ≥ 3:1) проверяется unit-тестом в обеих темах (опыт Room-designing).

### 10.3. Ключевые компоненты
`Button`, `IconButton`, `Input`, `Select`, `DateRangePicker` (собственный, с ценами на днях), `Calendar`, `Sheet` (мобильная шторка), `Dialog`, `Toast` (Sonner), `BentoGrid`, `ItemCard`, `Gallery`, `PriceTicket` (липкая панель-билет), `BookingTimeline`, `RentalTicket` (билет с QR), `ProtocolCamera`, `RatingBadge`, `TrustMeter`, `MapView`, `ChatThread`, `KpiCard`, `IncomeChart` (Recharts), `EmptyState`, `Skeleton`.

### 10.4. Экраны (суть)
- **Главная:** постерный заголовок «БЕРИ, А НЕ ПОКУПАЙ», 3D-сцена парящих вещей с параллаксом, ИИ-поиск, бегущая строка категорий, бенто «Рядом с вами / Популярное / Наборы», блок «Как работает защита» (scroll-сцена из 3 шагов с билетом), цифры, отзывы, CTA «Сдать вещь».
- **Каталог:** сплит «список | карта», фильтры в шторке на мобиле, чипы активных фильтров, бесконечная прокрутка, View Transition в карточку.
- **Карточка:** галерея/3D, липкий `PriceTicket`, календарь, владелец + TrustMeter, защита сделки, отзывы, карта района, похожие.
- **Бронь:** `BookingTimeline`, `RentalTicket`, действия текущего шага, протоколы, чат.
- **Кабинет владельца:** бенто KPI, график доходов, заявки «в один клик», календарь всех вещей.
- **Кабинет арендатора:** активная аренда с обратным отсчётом, история, избранное, бейджи, «сэкономлено».

### 10.5. Производительность
Code-splitting по маршрутам; 3D и GSAP — динамический импорт; изображения Cloudinary `f_auto,q_auto,w_*` + `srcset`; шрифты `font-display: swap` + preload; TanStack Query кэш; `content-visibility` для длинных списков; правила `vercel-react-best-practices`.

### 10.6. SEO
SSR/ISR Next.js для `/`, `/catalog`, категорий и карточек; `generateMetadata`, `sitemap.ts`, `robots.ts`; OG-картинки через `next/og` (`/items/[id]/opengraph-image`); JSON-LD `Product` + `Offer` + `AggregateRating`.

## 11. Безопасность

helmet (CSP с разрешёнными доменами Cloudinary, OSM, Telegram, Google), CORS по списку, rate limit (auth 10/мин, ai 20/мин, общий 300/мин), zod на всех входах, Prisma (нет SQL-инъекций), проверка владения ресурсом в каждом сервисе, загрузка файлов только подписанная в Cloudinary с ограничением типа/размера, санитизация текста (DOMPurify на выводе markdown), секреты в `.env` (есть `.env.example`), npm audit в CI.

## 12. Фоновые задачи (node-cron в api)

| Задача | Период |
|---|---|
| Истечение pending (24 ч) и approved без оплаты (2 ч) | каждые 5 мин |
| Напоминания о выдаче/возврате | каждые 15 мин |
| Отправка Outbox (бот, email) с ретраями | каждые 30 с |
| Публикация слепых отзывов (оба оставили или прошло 14 дней) | каждый час |
| Продление подписок, истечение Premium | ежедневно |
| Пересчёт trust-рейтинга и бейджей | ежедневно |

## 13. Проверки

| Команда | Что делает |
|---|---|
| `npm run dev` | web + api + bot параллельно |
| `npm run check` | eslint + tsc + сборка — после каждого этапа (D-20) |
| `npm test` | unit-тесты (Vitest) — в этапе 20 и по необходимости |
| `npm run test:api` | интеграционные тесты API с тестовой БД |
| `npm run e2e` | Playwright: Chromium, WebKit, мобильный viewport |
| `npm run lighthouse` | Lighthouse CI для 3 страниц |
| `npm run db:seed` | демо-данные: 20 пользователей, 80 вещей, 40 броней во всех статусах |

## 14. Критерии приёмки (AC)

| ID | Критерий |
|---|---|
| AC-01 | Вход email, Google, Telegram (сайт и Mini App) ведёт в один аккаунт после связки |
| AC-02 | Две параллельные брони на пересекающиеся даты: вторая получает 409 (проверено тестом с конкурентными запросами) |
| AC-03 | `calculatePrice` совпадает с таблицей 30 эталонных случаев |
| AC-04 | Недопустимый переход статуса → 409, допустимый пишет событие и уведомление |
| AC-05 | Вебхук ЮKassa, пришедший дважды, не меняет состояние второй раз |
| AC-06 | Залог: холд → отмена при `completed` без ущерба; частичный capture при решении спора |
| AC-07 | Точный адрес не отдаётся API до статуса `paid` |
| AC-08 | Телефон в чате до оплаты маскируется |
| AC-09 | ИИ-поиск возвращает валидные фильтры для 20 эталонных запросов; при падении Gemini работает обычный поиск |
| AC-10 | Бот: «Подтвердить» от чужого пользователя отклоняется |
| AC-11 | Mini App открывается из бота по deep-link на конкретную бронь |
| AC-12 | Lighthouse ≥ 90 (Performance, A11y, Best Practices, SEO) на `/`, `/catalog`, `/items/:id` |
| AC-13 | Нет ошибок axe на ключевых экранах; работает клавиатура; `prefers-reduced-motion` отключает параллакс и 3D-вращение |
| AC-14 | break-ui: худшие данные не ломают ItemCard, профиль, чат, кабинет |
| AC-15 | Сценарий PRD § 7 проходит e2e-тестом от начала до конца |
| AC-16 | Premium снижает комиссию до 5 % и снимает лимит объявлений |

## 15. Порядок работы агента

1. Перед работой прочитать PRD, SPEC, TASKS и `CLAUDE.md`.
2. Брать ближайший незакрытый подпункт текущего этапа; записать его в «Текущая работа».
3. Применять нужный скилл (таблица PRD § 13 и колонка «Скиллы» в TASKS).
4. Проверять результат и только потом ставить `[x]` и строку в журнал.
5. После этапа — `npm run check`, остановиться, ждать подтверждения (D-19).
6. Новые решения — в § 1 этого файла.
