# ShareThings — инструкции для агента

Дипломный проект: маркетплейс аренды вещей (сайт + Telegram Mini App + бот).

## Документы (читать перед работой)

- [PRD.md](PRD.md) — что делаем и зачем.
- [SPEC.md](SPEC.md) — как делаем; § 1 — журнал решений (D-xx).
- [TASKS.md](TASKS.md) — этапы и чекбоксы. Правила отметок — в начале файла.
- `../references/` — PRD/SPEC/TASKS прошлых проектов пользователя (Room-designing, Rag, CMS) как образец.

## Правила работы

- Один этап за раз. После этапа: `npm run check`, журнал в TASKS.md, остановиться и ждать подтверждения (D-19).
- `[x]` ставится только после проверки. Новые решения — в SPEC § 1.
- Скиллы лежат в `.claude/skills/`; какие нужны — в строке «Скиллы» каждого этапа.
- Всегда: `karpathy-guidelines` (простота, точечные правки, проверяемая цель) и `anti-ai-slop` (тексты, код, отчёты).
- Дизайн: токены «Pink Graphite» (SPEC § 10.2). Обе темы равноправны. Текст на розовой заливке — всегда `text-on-accent`.
  Запрещено: фиолетовые градиенты, градиентный текст, свечение, эмодзи в интерфейсе, «New ✨», пульсирующие точки.
- Цвета — только через токены (`bg-surface`, `text-muted`, `text-accent-text` …), не hex в компонентах.
- Деньги — целые копейки (D-18), форматирование `formatMoney` из `@sharethings/shared`.
- Секреты — только в `.env` (шаблон `.env.example`). Ключи вводит пользователь.

## Стек

npm workspaces: `apps/web` (Next.js 16 App Router, Tailwind 4, next-themes), `apps/api` (Express 5, Prisma 7 + adapter-pg),
`apps/bot` (grammY), `packages/shared` (zod-схемы, доменная логика). Node ≥ 22.12, TypeScript 6.

## Команды

| Команда | Что делает |
|---|---|
| `npm install` | зависимости всех пакетов + генерация Prisma Client |
| `npm run dev` | локальная БД PGlite :5433, API :4000, сайт :3000, бот |
| `npm run db:migrate` | применить миграции (локальная БД должна быть запущена) |
| `npm run db:seed` | демо-данные; очищает базу, на не-localhost требует `-- --allow-remote` |
| `npm run check` | линтер + типы + сборка — после каждого этапа |
| `npm test` | unit-тесты — в итоговом тестировании (этап 20) |
| `npm run e2e` | Playwright (системный Edge; `PW_CHANNEL=chrome` для Chrome) |
| `npm run build` | сборка сайта |
