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

## Скиллы Claude Code

Проект собирался с помощью агента Claude Code. Почти все скиллы взяты из пакета [proweb-skills](https://www.npmjs.com/package/proweb-skills) (версия 0.1.3, 42 скилла в каталоге). Исключение — `karpathy-guidelines` и `unslop`: они перенесены из проекта Rag. Скиллы лежат в [`.claude/skills/`](.claude/skills/). Какие нужны на каждом этапе, указано в строке «Скиллы» в [TASKS.md](TASKS.md).

Установка и проверка (PRD § 13):

```bash
npx proweb-skills@latest install frontend-design taste impeccable apple-design emil-design-eng prototype --agent claude
npx proweb-skills@latest install animate find-animation-opportunities review-animations animation-performance remove-animations --agent claude
npx proweb-skills@latest install gsap-core gsap-react gsap-scrolltrigger gsap-timeline gsap-plugins gsap-performance --agent claude
npx proweb-skills@latest install threejs-animation threejs-shaders threejs-postprocessing mobile-native ask-sonner pick-ui-library --agent claude
npx proweb-skills@latest doctor
```

`anti-ai-slop`, `vercel-react-best-practices`, `break-ui` и остальные `threejs-*` тоже из proweb-skills: их установили ещё в проекте Room-designing и скопировали сюда.

| Группа | Скиллы | Где применялись |
|---|---|---|
| Качество кода и текстов | `karpathy-guidelines`, `anti-ai-slop`, `unslop` | на всех этапах: простые точечные правки, тексты интерфейса и документации без штампов |
| Дизайн интерфейса | `frontend-design`, `taste`, `impeccable`, `apple-design`, `emil-design-eng`, `prototype`, `pick-ui-library` | дизайн-система «Pink Graphite», UI-кит, каталог, карточка вещи, кабинеты, Premium |
| Проверка интерфейса | `break-ui` | страница `/ui`: переключатель «Демо / Худший случай», длинные имена, пустые списки, большие числа |
| Мобильная версия и Mini App | `mobile-native` | Telegram Mini App, безопасные отступы, нижние панели, поля ввода без зума |
| React и производительность | `vercel-react-best-practices` | Next.js App Router, загрузка данных, размер бандла |
| Уведомления | `ask-sonner` | тосты об ошибках и успешных действиях |
| Графики | `dataviz` | кабинет владельца и админ-панель |
| Анимации | `animate`, `find-animation-opportunities`, `review-animations`, `improve-animations`, `animation-performance`, `remove-animations`, `animation-vocabulary` | переходы, появление карточек, учёт `prefers-reduced-motion` |
| GSAP | `gsap-core`, `gsap-react`, `gsap-scrolltrigger`, `gsap-timeline`, `gsap-plugins`, `gsap-utils`, `gsap-performance` | анимации главной страницы при прокрутке |
| Three.js | `threejs-fundamentals`, `threejs-react-three-fiber`, `threejs-geometry`, `threejs-materials`, `threejs-lighting`, `threejs-textures`, `threejs-loaders`, `threejs-asset-pipeline`, `threejs-interaction`, `threejs-animation`, `threejs-shaders`, `threejs-postprocessing`, `threejs-performance` | 3D-блок на главной странице и параллакс от гироскопа |
| Встроенный скилл Claude (не proweb) | `built-in-browser` | проверка сайта на проде, настройка Render и Vercel через браузер |
