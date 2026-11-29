# ShareThings

Аренда вещей у людей рядом: сайт, Telegram Mini App и бот. Залог через холд, фото-протокол при передаче и возврате, отзывы и ИИ-помощник.

Документы: [PRD](PRD.md) · [SPEC](SPEC.md) · [TASKS](TASKS.md) · [Архитектура](docs/architecture.md) · [ER](docs/er.md) · [Деплой](docs/DEPLOY.md) · [Отчёт тестов](docs/test-report.md)

## Запуск

Нужны Node.js 22.12+ и npm. Docker не нужен: локальная база — PGlite (PostgreSQL в WebAssembly).

```powershell
npm install
```

```powershell
Copy-Item .env.example .env
```

```powershell
npm run dev
```

В отдельном терминале, когда база запустилась (один раз и после новых миграций):

```powershell
npm run db:migrate
```

Демо-данные (20 пользователей, 80 вещей, 40 броней; очищают локальную базу):

```powershell
npm run db:seed
```

| Сервис | Адрес |
|---|---|
| Сайт | http://localhost:3000 |
| API | http://localhost:4000/api/v1/health |
| База (PGlite) | 127.0.0.1:5433 |
| Бот | запускается, если в `.env` задан `TELEGRAM_BOT_TOKEN` |

## Проверки

```powershell
npm run check
```

```powershell
npm run e2e
```

## Стек

Next.js 16 · React 19 · TypeScript 6 · Tailwind 4 · Express 5 · Prisma 7 · PostgreSQL · grammY · Gemini API · ЮKassa (тест) · Cloudinary · Leaflet/OpenStreetMap.

## Демо-аккаунты (локально, после `npm run db:seed`)

Пароль у всех — `secret123`. Seed ставит его только в локальной базе; на удалённой войдите через Google/Telegram
или зарегистрируйтесь.

| Роль | Email |
|---|---|
| Арендатор | `aziz@demo.sharethings.uz` |
| Администратор | `admin@demo.sharethings.uz` |

## Возможности

- Каталог с поиском по опечаткам, фильтрами, картой и ИИ-поиском обычной фразой.
- Бронь с запросом или мгновенная, оплата с холдом залога (ЮKassa test / mock).
- Фото-протокол выдачи и возврата, споры с ИИ-сводкой для модератора.
- Чат с маскировкой контактов до оплаты, слепые отзывы, рейтинг и уровень доверия.
- Кабинеты арендатора и владельца, Premium (комиссия 5 % вместо 10 %, поднятие объявлений).
- Админ-панель: модерация, жалобы, споры, категории, промокоды, журнал действий.
- Telegram Mini App и бот с уведомлениями; PWA, sitemap, тёмная и светлая темы, 3D на главной.
