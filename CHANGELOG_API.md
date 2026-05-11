# Qleex API Changelog

Документирует все изменения публичного API. Ориентирован на разработчиков
мобильного приложения и внешних клиентов.

Формат: [Keep a Changelog](https://keepachangelog.com/ru/1.0.0/)

## Соглашения

| Раздел | Когда использовать |
|--------|--------------------|
| `### Added` | Новый эндпоинт, новое необязательное поле в DTO |
| `### Changed` | Изменилось поведение, переименовано поле |
| `### Removed` | Удалён эндпоинт или поле |
| `### Breaking` | Новый **обязательный** параметр, удалено поле которое использовалось |
| `### Fixed` | Исправлено некорректное поведение API |

**Правило:** при любом изменении `src/openapi.yaml` добавить запись в `[Unreleased]`
перед коммитом. CI проверяет это автоматически (`npm run check:api-changelog`).

---

## [Unreleased]

<!-- Добавляй сюда новые изменения до следующего релиза -->

### Breaking

- `UserDto.gender` стал **обязательным** полем (enum `NOT_SPECIFIED | MALE | FEMALE`).
  Backend всегда возвращает значение (default `NOT_SPECIFIED`); клиенты, формирующие
  объект `User` локально (mocks, тестовые фикстуры), обязаны явно указывать `gender`.
- `SalonMasterServiceDto.priceKopecks` (int, копейки) переименован в `price`
  (int, рубли) для соответствия общей конвенции API ("money-in-rubles"). Соседние
  DTO (`MasterServiceDto.price`, `SalonServiceDto.price`) уже используют рубли —
  это выравнивает поведение.

### Added

- `UserDto.birthDate` (optional, `date`) и `UserDto.ageDeclaredAt` (optional,
  `date-time`) — V39 demographics. `birthDate` редактируется через
  `PUT /app/me`, `ageDeclaredAt` устанавливается при первичной регистрации
  (immutable post-set).
- Drift sync: спецификация подтянула накопленные backend-эндпоинты — FNS НПД
  partner (`/app/masters/me/fns/*`), master tax status (`/app/masters/me/tax-status`),
  fee promotion (admin), city detection by IP, legal acceptances
  (`/app/legal/*`), 289-ФЗ ranking/dispute стенды. DTO добавлены без изменения
  существующих контрактов.

Типизированные клиенты для ранее незадокументированных эндпоинтов:

- `GET /api/v1/public/salons/search` — публичный поиск салонов
- `GET /api/v1/public/salons/{salonId}/open-in/{provider}` — deep-link в карты
- `GET /api/v1/admin/location-quality` — админ-репорт по качеству геоданных
- `/api/v1/admin/salons/export/*` — CSV/XLSX-экспорт салонов (admin)
- `/api/v1/app/me/addresses/**` — 5 роутов для сохранённых адресов клиента

Широкие DTO (`MasterProfileDto`, `MasterProfileSummaryDto`,
`UpsertMasterProfileDto`) получили полный набор geo/privacy/confidence-полей,
которые уже существовали на бэкенде, но отсутствовали в спецификации:
`precisionLevel`, `shortAddress`, `landmark`, `accessNotes`, `confidence`,
`distanceKm`, `avgResponseMinutes`, `lastActiveAt`, `createdAt`, `profileType`.

---

## [1.0.0] - 2026-03-01

Первый публичный релиз. Задокументировано текущее состояние API.

### Added

#### Аутентификация — `/api/v1/auth/`

Все auth-эндпоинты публичные (не требуют токена).
Rate limit: 10 req/min на `/verify`, 20 req/min на остальные auth.

| Метод | Путь | Описание |
|-------|------|----------|
| `POST` | `/auth/phone/request` | Запрос OTP на телефон. Тело: `{ phone: string }`. Хэдер `X-Turnstile-Token` опционален |
| `POST` | `/auth/phone/verify` | Верификация phone OTP → токены. Тело: `{ phone, code, deviceId? }` |
| `POST` | `/auth/email/request` | Запрос OTP на email. Тело: `{ email: string }` |
| `POST` | `/auth/email/verify` | Верификация email OTP → токены. Тело: `{ email, code, deviceId? }` |
| `POST` | `/auth/telegram` | Вход через Telegram Mini App. Тело: `{ initData: string, deviceId? }` — HMAC-SHA256 от бота |
| `POST` | `/auth/telegram/intent` | Создать deep-link сессию. Ответ: `{ sessionToken, deepLink, expiresInSeconds }` |
| `POST` | `/auth/telegram/verify` | Верификация deep-link OTP. Тело: `{ sessionToken, code, deviceId? }` |
| `POST` | `/auth/google` | Google OAuth. Тело: `{ idToken, deviceId? }`. Требует `app.auth.oauth.google.enabled=true` |
| `POST` | `/auth/apple` | Apple OAuth. Тело: `{ idToken, deviceId? }`. Требует `app.auth.oauth.apple.enabled=true` |
| `POST` | `/auth/refresh` | Ротация refresh-токена. Тело: `{ refreshToken, deviceId? }`. Reuse → все токены аннулируются |

**TokenResponseDto** (ответ verify/OAuth):
```json
{
  "accessToken": "string",   // JWT, живёт 15 мин
  "refreshToken": "string",  // UUID, живёт 30 дней
  "tokenType": "Bearer",
  "newUser": true            // true если пользователь только что создан
}
```

**Коды ошибок** (`errorCode` в `ApiResponse`):
| Код | Ситуация |
|-----|---------|
| `OTP_INVALID` | Неверный или просроченный OTP |
| `OTP_MAX_ATTEMPTS` | Превышено кол-во попыток (5) |
| `OTP_RATE_LIMIT` | Слишком частые запросы (3 за 10 мин) |
| `OAUTH_PROVIDER_DISABLED` | OAuth провайдер выключен |
| `RATE_LIMIT_EXCEEDED` | Превышен rate limit IP |

---

#### Профиль пользователя — `/api/v1/app/me`

Требует `Authorization: Bearer <accessToken>`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/app/me` | Текущий пользователь |
| `PUT` | `/app/me` | Обновить имя. Тело: `{ name: string }` |

**UserDto:**
```json
{
  "id": "uuid",
  "name": "string",
  "role": "CLIENT | MASTER | ADMIN | SUPPORT",
  "status": "ACTIVE | SUSPENDED | BANNED",
  "phone": "string?",
  "email": "string?",
  "telegramChatId": "int64?",
  "createdAt": "ISO-8601"
}
```

---

#### Мастера — публичные эндпоинты `/api/v1/public/masters/`

Не требуют токена.

| Метод | Путь | Параметры | Описание |
|-------|------|-----------|----------|
| `GET` | `/public/masters` | `?city=` `?q=` `?sort=DEFAULT\|RATING\|POPULAR\|NEWEST` `?salonId=` | Каталог мастеров. Fuzzy-поиск по имени и услугам |
| `GET` | `/public/masters/{masterId}` | — | Полный профиль мастера |
| `GET` | `/public/masters/{masterId}/slots` | `?date=YYYY-MM-DD` `?serviceId=uuid` | Свободные слоты. Возвращает `SlotDto[]` |
| `GET` | `/public/masters/{masterId}/reviews` | — | Отзывы мастера |

**MasterProfileSummaryDto** (список):
```json
{
  "id": "uuid",
  "displayName": "string",
  "avatarUrl": "string?",
  "bio": "string?",
  "city": "string",
  "services": "MasterServiceDto[]",
  "averageRating": "double?",
  "reviewCount": "int64",
  "premium": "boolean",
  "featured": "boolean",
  "salonId": "uuid?",
  "salonName": "string?"
}
```

**MasterProfileDto** (детальный):
```json
{
  "id": "uuid",
  "userId": "uuid",
  "displayName": "string",
  "avatarUrl": "string?",
  "bio": "string?",
  "city": "string",
  "active": "boolean",
  "cancellationWindowHours": "int",    // 0 = бесплатная отмена в любое время
  "timezone": "string",                // IANA, например "Europe/Moscow"
  "services": "MasterServiceDto[]",
  "schedule": "MasterScheduleDto[]",
  "portfolio": "PortfolioPhotoDto[]",
  "averageRating": "double?",
  "reviewCount": "int64",
  "premium": "boolean",
  "createdAt": "ISO-8601"
}
```

**MasterServiceDto:**
```json
{
  "id": "uuid",
  "title": "string",
  "price": "int",       // рубли (не копейки)
  "durationMinutes": "int",
  "active": "boolean"
}
```

**SlotDto:**
```json
{ "startsAt": "ISO-8601", "endsAt": "ISO-8601" }
```

**ReviewDto:**
```json
{
  "id": "uuid",
  "clientId": "uuid",
  "clientName": "string",
  "rating": "int",   // 1–5
  "text": "string?",
  "createdAt": "ISO-8601"
}
```

---

#### Мастера — управление профилем `/api/v1/app/masters/me`

Требует роль `MASTER`.

| Метод | Путь | Описание |
|-------|------|----------|
| `POST` | `/app/masters/me` | Создать профиль мастера |
| `GET` | `/app/masters/me` | Свой профиль |
| `PUT` | `/app/masters/me` | Обновить профиль |
| `POST` | `/app/masters/me/services` | Добавить услугу |
| `PUT` | `/app/masters/me/services/{serviceId}` | Обновить услугу |
| `DELETE` | `/app/masters/me/services/{serviceId}` | Скрыть услугу (soft delete) |
| `PUT` | `/app/masters/me/schedule` | Заменить расписание целиком |
| `POST` | `/app/masters/me/portfolio` | Добавить фото (макс. 20) |
| `DELETE` | `/app/masters/me/portfolio/{photoId}` | Удалить фото |
| `GET` | `/app/masters/me/subscription` | Статус подписки |
| `POST` | `/app/masters/me/subscription` | Подписаться на PREMIUM (30 дней) |
| `DELETE` | `/app/masters/me/subscription` | Отменить подписку |
| `GET` | `/app/masters/me/earnings?from=&to=` | Доходы за период. Даты — ISO-8601 |

**UpsertMasterProfileDto:**
```json
{
  "displayName": "string",
  "avatarUrl": "string?",
  "bio": "string?",
  "city": "string",
  "cancellationWindowHours": "int(0-168)",
  "timezone": "string?"   // IANA timezone
}
```

**UpsertScheduleDto:**
```json
{ "slots": [{ "dayOfWeek": "MON|TUE|WED|THU|FRI|SAT|SUN", "startTime": "HH:mm", "endTime": "HH:mm" }] }
```

**PortfolioPhotoDto:**
```json
{
  "id": "uuid",
  "url": "string",
  "thumbnailUrl": "string?",   // 200×200 JPEG (генерируется асинхронно)
  "mediumUrl": "string?",      // 800×800 JPEG (генерируется асинхронно)
  "sortOrder": "int",
  "moderationStatus": "APPROVED | REJECTED"
}
```

**EarningsDto:**
```json
{
  "totalKopecks": "int64",        "total": "int64",        // рубли
  "platformFeeKopecks": "int64",  "platformFee": "int64",
  "payoutKopecks": "int64",       "payout": "int64",
  "bookingsCount": "int"
}
```

**SubscriptionDto:**
```json
{
  "id": "uuid",
  "plan": "FREE | PREMIUM",
  "status": "ACTIVE | CANCELLED | EXPIRED",
  "startsAt": "ISO-8601",
  "endsAt": "ISO-8601?"
}
```

---

#### Бронирования — `/api/v1/app/bookings/`

Требует аутентификацию. CLIENT видит свои, MASTER — к себе.

| Метод | Путь | Роль | Описание |
|-------|------|------|----------|
| `POST` | `/app/bookings` | CLIENT | Создать бронь |
| `GET` | `/app/bookings` | CLIENT/MASTER | Свои брони |
| `GET` | `/app/bookings/{bookingId}` | CLIENT/MASTER | Конкретная бронь |
| `DELETE` | `/app/bookings/{bookingId}` | CLIENT | Отменить |
| `POST` | `/app/bookings/{bookingId}/confirm` | MASTER | Подтвердить |
| `POST` | `/app/bookings/{bookingId}/complete` | MASTER | Завершить |
| `POST` | `/app/bookings/{bookingId}/no-show` | MASTER | Неявка клиента |
| `POST` | `/app/bookings/{bookingId}/cancel` | MASTER | Отменить |
| `POST` | `/app/bookings/{bookingId}/review` | CLIENT | Оставить отзыв (только COMPLETED) |

**CreateBookingDto:**
```json
{ "masterId": "uuid", "serviceId": "uuid", "startsAt": "ISO-8601" }
```

**BookingDto:**
```json
{
  "id": "uuid",
  "clientId": "uuid",
  "masterId": "uuid",
  "masterName": "string",
  "serviceId": "uuid",
  "serviceTitle": "string",
  "startsAt": "ISO-8601",
  "endsAt": "ISO-8601",
  "status": "PENDING | CONFIRMED | CANCELLED | COMPLETED | NO_SHOW",
  "cancelledBy": "CLIENT | MASTER | SYSTEM | null",
  "cancelReason": "string?",
  "lateCancellation": "boolean",           // true если отмена позже cancellationWindowHours
  "paymentStatus": "CREATING | PENDING | AUTHORIZED | CAPTURED | REFUNDED | FAILED | CANCELED | null",
  "depositConfirmationUrl": "string?",     // URL страницы оплаты (только для PENDING)
  "createdAt": "ISO-8601"
}
```

Статусная машина брони:
```
PENDING → CONFIRMED → COMPLETED
                    → NO_SHOW
PENDING → CANCELLED
CONFIRMED → CANCELLED
```

---

#### Отзывы

| Метод | Путь | Описание |
|-------|------|----------|
| `POST` | `/app/bookings/{bookingId}/review` | Создать отзыв. Только CLIENT, только COMPLETED бронь, только один раз |
| `GET` | `/public/masters/{masterId}/reviews` | Отзывы мастера |

**CreateReviewDto:**
```json
{ "rating": "int(1-5)", "text": "string?" }
```

---

#### Салоны

| Метод | Путь | Роль | Описание |
|-------|------|------|----------|
| `GET` | `/public/salons/{salonId}` | — | Публичная страница салона |
| `POST` | `/app/salons` | MASTER | Создать салон |
| `GET` | `/app/salons/me` | MASTER | Свой салон |
| `PUT` | `/app/salons/me` | MASTER | Обновить салон |
| `POST` | `/app/salons/me/masters/{userId}` | MASTER | Пригласить мастера |
| `DELETE` | `/app/salons/me/masters/{userId}` | MASTER | Удалить мастера |

**SalonDto:**
```json
{
  "id": "uuid",
  "name": "string",
  "logoUrl": "string?",
  "primaryColor": "string?",   // hex, например "#7C3AED"
  "masterCount": "int",
  "createdAt": "ISO-8601"
}
```

---

#### Загрузка файлов

| Метод | Путь | Описание |
|-------|------|----------|
| `POST` | `/app/upload/presigned-url` | Получить pre-signed S3 URL для прямой загрузки. Лимит: 5 MB, только `image/*` |

**PresignedUrlRequestDto:**
```json
{ "contentType": "string",   // например "image/jpeg"
  "fileSize": "int64" }      // байты, >= 1

```

**PresignedUrlResponseDto:**
```json
{
  "uploadUrl": "string",   // PUT сюда файл напрямую (5 мин)
  "publicUrl": "string",   // URL после загрузки
  "key": "string"          // ключ для AddPortfolioPhotoDto.storageKey
}
```

---

#### Аналитика (клиентская)

| Метод | Путь | Описание |
|-------|------|----------|
| `POST` | `/public/events` | Трекинг событий (без токена). Тело: `{ events: TrackEventDto[] }` (1–50) |
| `POST` | `/app/events` | Трекинг событий (с токеном) |

---

#### Платёжный webhook

| Метод | Путь | Описание |
|-------|------|----------|
| `POST` | `/webhooks/tbank` | Входящий webhook от T-Bank. Token signature verification. Content-Type: application/json |

---

#### Администрирование — `/api/v1/admin/`

Требует роль `ADMIN`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/admin/users` | Список всех пользователей |
| `GET` | `/admin/users/{id}` | Пользователь с идентификаторами |
| `PATCH` | `/admin/users/{id}/status` | Изменить статус: `{ status: ACTIVE\|SUSPENDED\|BANNED }` |
| `PATCH` | `/admin/users/{id}/role` | Изменить роль: `{ role: CLIENT\|MASTER\|ADMIN\|SUPPORT }` |
| `PATCH` | `/admin/users/{id}/platform-fee` | Установить комиссию: `{ platformFeePercent: number }` |
| `PATCH` | `/admin/masters/{masterId}/featured` | Выделить мастера: `{ featured: boolean }` |
| `PATCH` | `/admin/portfolio/{photoId}/moderate` | Модерация фото: `?status=APPROVED\|REJECTED` |
| `GET` | `/admin/bookings` | Все бронирования (пагинация) |
| `GET` | `/admin/stats` | `{ totalUsers, totalMasters, totalBookings, pendingBookings }` |
| `GET` | `/admin/audit` | Лог аудита (пагинация) |
| `GET` | `/admin/analytics/overview` | Сводка KPI за период (`?from=&to=`) |
| `GET` | `/admin/analytics/users` | Аналитика пользователей |
| `GET` | `/admin/analytics/bookings` | Аналитика бронирований |
| `GET` | `/admin/analytics/masters` | Аналитика мастеров |
| `GET` | `/admin/analytics/services` | Аналитика услуг |
| `GET` | `/admin/analytics/funnel` | Воронка конверсии |
| `GET` | `/admin/analytics/realtime` | Real-time метрики |

---

#### Поддержка — `/api/v1/support/`

Требует роль `SUPPORT` или `ADMIN`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/support/users` | Поиск пользователей (`?q=`) |
| `GET` | `/support/users/{id}` | Детали пользователя |
| `GET` | `/support/bookings` | Бронирования (пагинация) |

---

### Структура ответа

Все эндпоинты возвращают `ApiResponse<T>`:

```json
{
  "success": "boolean",
  "data": "T?",
  "message": "string?",
  "error": "string?",
  "errorCode": "string?"   // машиночитаемый код для клиентской обработки
}
```

### Авторизация

- **Access token:** JWT, живёт 15 мин. Хэдер: `Authorization: Bearer <token>`
- **Refresh token:** UUID, живёт 30 дней. Ротация при каждом использовании
- **Device binding:** `deviceId` в verify/refresh — UUID генерируется клиентом единожды, хранится локально
- **Refresh reuse:** повторное использование отозванного refresh-токена аннулирует ВСЕ токены пользователя

### Форматы

- **Цены:** API — рубли (`Int`), БД — копейки. Конвертация на бэке
- **Даты:** ISO-8601 (`2026-03-01T12:00:00Z`)
- **Enum'ы:** строки в верхнем регистре
- **UUID:** `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`
