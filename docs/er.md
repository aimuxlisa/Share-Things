# ER-диаграмма ShareThings

Источник истины — [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma). Здесь — ключевые сущности и связи для пояснительной записки. Служебные таблицы (RefreshToken, Verification, Outbox, AiUsage, AuditLog, Badge) опущены.

```mermaid
erDiagram
    User ||--o{ AuthIdentity : "входит через"
    User ||--o{ Item : "владеет"
    User ||--o{ Booking : "арендует (renter)"
    User ||--o{ Booking : "сдаёт (owner)"
    User ||--o{ Review : "пишет"
    User ||--o{ Review : "получает"
    User ||--o{ Favorite : "добавляет"
    User ||--o{ Subscription : "оформляет"

    Category ||--o{ Item : "содержит"
    Category |o--o{ Category : "родитель"

    Item ||--o{ ItemPhoto : "фото"
    Item ||--o{ ItemBlock : "закрытые даты"
    Item ||--o{ Booking : "бронируется"
    Item ||--o{ Favorite : ""

    Booking ||--o{ BookingEvent : "история статусов"
    Booking ||--o{ HandoverProtocol : "выдача и возврат"
    Booking ||--o{ Payment : "аренда и холд"
    Booking ||--o{ Payout : "выплата владельцу"
    Booking ||--o{ Review : "до 2 отзывов"
    Booking ||--o| Dispute : "спор"
    Booking ||--o| Conversation : "чат"
    Booking }o--o| PromoCode : "скидка"

    Conversation ||--o{ ConversationParticipant : ""
    Conversation ||--o{ Message : ""
    Subscription ||--o{ Payment : "продления"

    User {
        string id PK
        string email UK
        string name
        enum role "user | admin"
        float ratingAvg
        int trustScore "0–100"
        bigint telegramChatId UK
    }
    Item {
        string id PK
        string ownerId FK
        string categoryId FK
        string title "GIN trigram"
        bigint pricePerDay "копейки"
        bigint pricePerHour "nullable"
        bigint deposit "nullable → 30 %"
        float lat "GiST ll_to_earth"
        float lng
        enum status "draft | active | paused | blocked"
    }
    Booking {
        string id PK
        int number UK "№ билета"
        string itemId FK
        string renterId FK
        string ownerId FK
        timestamp startAt "[start, end)"
        timestamp endAt
        enum status "10 статусов"
        bigint total "rent + commission"
        bigint deposit "холд"
    }
    HandoverProtocol {
        string bookingId FK
        enum kind "handover | return"
        string_array photos
        json checklist
        json aiDamageReport
    }
    Payment {
        string id PK
        enum kind "rent | deposit_hold | subscription"
        enum status
        string idempotenceKey UK
        string providerPaymentId UK
    }
    Review {
        string bookingId FK
        string authorId FK
        int rating "1–5"
        timestamp publishedAt "слепое раскрытие"
    }
```

## Ограничения в базе (миграция 0002)

| Ограничение | Что гарантирует |
|---|---|
| `Booking_no_overlap` — `EXCLUDE USING gist (itemId =, tsrange(startAt, endAt) &&)` для статусов approved, paid, handed_over | Две активные брони одной вещи не пересекаются даже при одновременных запросах (AC-02) |
| `Booking_range_check`, `ItemBlock_range_check` | Конец позже начала |
| `Item_price_check`, `Item_discount_check`, `Item_days_check`, `Item_coords_check` | Цены положительные, скидки 0–90 %, сроки и координаты корректны |
| `Review_rating_check` | Оценка 1–5 |
| `PromoCode_kind_check` | Промокод — либо процент, либо сумма |
| `Item_location_gist` | Быстрый поиск в радиусе через `earth_box` |
| `Item_title_trgm` | Поиск по названию с опечатками |

## Статусы брони

```mermaid
stateDiagram-v2
    [*] --> pending: запрос
    [*] --> approved: мгновенная бронь
    pending --> approved: владелец подтвердил
    pending --> rejected: владелец отклонил
    pending --> expired: 24 ч без ответа
    pending --> cancelled: арендатор отменил
    approved --> paid: оплата (вебхук)
    approved --> expired: 2 ч без оплаты
    approved --> cancelled
    paid --> handed_over: протокол выдачи подтвердили оба
    paid --> cancelled: возврат по правилам
    handed_over --> returned: протокол возврата подтвердили оба
    handed_over --> disputed
    returned --> completed: холд снят
    returned --> disputed
    disputed --> completed: решение админа
    completed --> [*]
    rejected --> [*]
    expired --> [*]
    cancelled --> [*]
```
