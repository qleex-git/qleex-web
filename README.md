# Qleex Web

[![Frontend CI](https://github.com/qleex-com/qleex-web/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/qleex-com/qleex-web/actions/workflows/frontend-ci.yml)

Next.js 16 фронтенд для платформы записи к бьюти-мастерам.
Работает как веб-сайт и как Telegram Mini App.

---

## Стек

| Компонент | Версия |
|---|---|
| Next.js | 16 (App Router) |
| React | 19 |
| TypeScript | 5 |
| Tailwind CSS | v4 |
| shadcn/ui | Radix UI |
| TanStack Query | v5 |
| Zustand | v5 (persist) |
| React Hook Form + Zod | v7 + v4 |
| Axios | v1 (JWT interceptors) |
| recharts | v3 |
| next-themes | dark/light mode |
| @telegram-apps/sdk-react | TMA SDK |
| Sentry | v10 |
| Vitest | v4 + RTL + MSW |

---

## Быстрый старт

### 1. Переменные окружения

```bash
cp .env.example .env.local
# NEXT_PUBLIC_API_URL=http://localhost:8080
```

### 2. Установка и запуск

```bash
npm install
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

### 3. Тесты и lint

```bash
npm test          # 1010 тестов (Vitest)
npm run lint      # ESLint
npm run build     # production build
```

### 4. Генерация TypeScript-типов

```bash
# Требует запущенного бэкенда
npm run gen:api
```

---

## Структура

```
src/
├── app/
│   ├── page.tsx                     — Главная
│   ├── auth/page.tsx                — OTP-авторизация (телефон/email)
│   ├── masters/
│   │   ├── page.tsx                 — Каталог мастеров (поиск, фильтры, сортировка)
│   │   └── [id]/page.tsx            — Профиль мастера + запись
│   ├── bookings/page.tsx            — Мои записи (клиент)
│   ├── profile/page.tsx             — Профиль пользователя
│   ├── salons/[id]/page.tsx         — Страница салона
│   ├── master/                      — Панель мастера
│   │   ├── dashboard/page.tsx       — Дашборд
│   │   ├── bookings/page.tsx        — Записи
│   │   ├── profile/page.tsx         — Профиль
│   │   ├── services/page.tsx        — Услуги
│   │   ├── schedule/page.tsx        — Расписание
│   │   ├── portfolio/page.tsx       — Портфолио
│   │   ├── salon/page.tsx           — Управление салоном
│   │   └── subscription/page.tsx    — Подписка
│   ├── admin/                       — Панель администратора
│   │   ├── page.tsx                 — Статистика
│   │   ├── users/                   — Пользователи (список + детальная)
│   │   ├── bookings/page.tsx        — Все записи
│   │   ├── audit/page.tsx           — Аудит лог
│   │   └── analytics/              — Аналитика
│   │       ├── page.tsx             — Обзор
│   │       ├── bookings/page.tsx    — Записи
│   │       ├── users/page.tsx       — Пользователи
│   │       ├── masters/page.tsx     — Мастера
│   │       ├── services/page.tsx    — Услуги
│   │       └── funnel/page.tsx      — Воронка
│   └── support/                     — Панель поддержки
│       ├── page.tsx                 — Дашборд
│       ├── bookings/page.tsx        — Записи
│       └── users/page.tsx           — Пользователи
├── components/
│   ├── layout/                      — TopBar, BottomNav, Providers
│   ├── shared/                      — MasterCard, BookingCard, BookingSheet,
│   │                                  ReviewCard, ReviewForm, SortChips, StarRating
│   ├── master/                      — MasterSidebar
│   ├── admin/                       — AdminSidebar, analytics charts (Line, Bar, Funnel, KPI)
│   ├── auth/                        — CountrySheet, TurnstileWidget
│   ├── analytics/                   — AnalyticsProvider
│   └── ui/                          — shadcn/ui (button, card, dialog, input, sheet, tabs...)
├── hooks/
│   ├── useBookings.ts               — CRUD записей
│   ├── useMasters.ts                — Каталог + профиль мастера
│   ├── useReviews.ts                — Отзывы
│   ├── useRequireAuth.ts            — Гард авторизации
│   ├── useDebounce.ts               — Дебаунс для поиска
│   └── admin/
│       ├── useAnalytics.ts          — Хуки аналитики
│       └── useDateRange.ts          — Диапазон дат
├── lib/
│   ├── axios.ts                     — Axios + Bearer interceptor + auto-refresh
│   ├── api.ts                       — Все API методы (клиент/мастер)
│   ├── admin-api.ts                 — API методы (admin/support)
│   ├── device-id.ts                 — Генерация deviceId
│   ├── analytics.ts                 — Трекинг событий
│   ├── phone-countries.ts           — Страны + коды телефонов
│   └── utils.ts                     — cn() и утилиты
├── stores/
│   ├── auth.ts                      — Zustand: user, tokens, logout
│   └── city.ts                      — Zustand: выбранный город
└── types/
    ├── api.ts                       — Типы API (временные, до gen:api)
    └── admin.ts                     — Типы админки
```

---

## Маршрутизация и доступ

| Путь | Доступ | Описание |
|---|---|---|
| `/` | Все | Главная страница |
| `/auth` | Неавторизованные | OTP-авторизация |
| `/masters` | Все | Каталог мастеров |
| `/masters/[id]` | Все | Профиль мастера + запись |
| `/salons/[id]` | Все | Страница салона |
| `/bookings` | Авторизованные | Мои записи |
| `/profile` | Авторизованные | Профиль пользователя |
| `/master/*` | MASTER, ADMIN | Панель управления мастера |
| `/admin/*` | ADMIN | Панель администратора |
| `/support/*` | SUPPORT, ADMIN | Панель поддержки |

---

## Авторизация

- **Phone/Email OTP**: ввод номера/email → одноразовый код → токены
- **Telegram Mini App**: `Telegram.WebApp.initData` → `POST /auth/telegram` → токены
- Токены хранятся в `localStorage` через Zustand persist
- Access token автоматически прикрепляется к каждому запросу (Axios interceptor)
- При 401 — автоматический refresh, затем повтор запроса
- Device ID генерируется и передаётся при верификации
- Rate limit 429 — обрабатывается с уведомлением пользователю

---

## Переменные окружения

| Переменная | По умолчанию | Описание |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080` | URL бэкенда |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | — | Cloudflare Turnstile (опционально) |
| `SENTRY_DSN` | — | Sentry DSN (опционально) |

---

## Тесты

- **1010 unit тестов**, 105 тест-файлов (Vitest 4 + React Testing Library + MSW)
- **80 E2E тестов** (Playwright: chromium + mobile-safari + visual)
- CI: GitHub Actions (Node.js 22) — lint, typecheck, unit tests, E2E
