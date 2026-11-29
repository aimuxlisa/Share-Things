# Архитектура ShareThings (TASKS 21.2)

```mermaid
flowchart LR
  B[Браузер] -->|HTTPS| W[apps/web<br/>Next.js 16, Vercel]
  T[Telegram] -->|Mini App| W
  T -->|webhook| BOT[apps/bot<br/>grammY, Render]
  W -->|/api/v1 rewrite| API[apps/api<br/>Express 5, Render]
  BOT -->|BOT_API_SECRET| API
  API --> DB[(PostgreSQL<br/>Neon)]
  API --> Y[ЮKassa<br/>холд и capture]
  Y -->|вебхуки| API
  API --> G[Gemini<br/>поиск, описание, споры]
  W -->|подписанная загрузка| C[Cloudinary]
  API -->|Outbox| BOT
```

Общие zod-схемы и доменная логика (цены, комиссия, переходы статусов брони) лежат в `packages/shared`, их используют и сайт,
и API.

## Состояния брони

```mermaid
stateDiagram-v2
  [*] --> pending: запрос
  [*] --> approved: мгновенная бронь
  pending --> approved: владелец подтвердил
  pending --> rejected: владелец отклонил
  pending --> expired: нет ответа
  pending --> cancelled: арендатор отменил
  approved --> paid: оплата + холд залога
  approved --> expired: не оплачено вовремя
  approved --> cancelled
  paid --> cancelled: холд снят
  paid --> handed_over: протокол выдачи
  handed_over --> returned: протокол возврата
  handed_over --> disputed: спор
  returned --> completed: залог снят
  returned --> disputed: спор
  disputed --> completed: решение модератора
  completed --> [*]
```

ER-диаграмма — [er.md](er.md). Деплой — [DEPLOY.md](DEPLOY.md). Отчёт тестов — [test-report.md](test-report.md).
