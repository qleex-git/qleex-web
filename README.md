# Qleex Web

[![Frontend CI](https://github.com/qleex-git/qleex-web/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/qleex-git/qleex-web/actions/workflows/frontend-ci.yml)

Next.js 16 фронтенд для платформы записи к бьюти-мастерам.
Работает как веб-сайт и как Telegram Mini App.
Обслуживает 4 поддомена: `qleex.com` (клиент), `master.qleex.com` (мастер), `admin.qleex.com` (админ), `support.qleex.com` (поддержка).

---

## Стек

| Компонент | Версия |
|---|---|
| Next.js | 16 (App Router) |
| React | 19 |
| TypeScript | 5 |
| Tailwind CSS | v4 |
| shadcn/ui + Radix UI | v3 |
| TanStack Query | v5 |
| Zustand | v5 (persist) |
| React Hook Form + Zod | v7 + v4 |
| Axios | v1 (JWT interceptors) |
| recharts | v3 |
| @dnd-kit | v6 (drag & drop) |
| date-fns + react-day-picker | v4 + v9 |
| next-themes | dark/light mode |
| @telegram-apps/sdk-react | v3 (TMA SDK) |
| @marsidev/react-turnstile | v1 (CAPTCHA) |
| @sentry/nextjs | v10 |
| Vitest + RTL + MSW | v4 + v16 + v2 |
| Playwright | v1.58 (E2E) |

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
npm test                      # 2213 unit тестов (Vitest)
npm run lint                  # ESLint
npx tsc --noEmit              # TypeScript type check
npm run build                 # production build
npm run test:e2e              # 80 E2E тестов (Playwright)
npm run test:e2e:visual       # visual regression (45 устройств)
npm run build:analyze         # анализ бандла
```

### 4. OpenAPI codegen

```bash
# Требует запущенного бэкенда на :8080
npm run gen:schema            # скачать openapi.yaml
npm run gen:api               # сгенерировать TypeScript-типы
npm run check:api-sync        # проверить синхронность (CI guard)
```

---

## Структура

```
src/
├── app/                         — Next.js App Router (91 страница)
│   ├── page.tsx                 — Главная
│   ├── auth/                    — OTP-авторизация (телефон/email/TMA)
│   ├── masters/                 — Каталог + профиль мастера + запись
│   ├── m/[slug]/                — Vanity URL (SSR)
│   ├── salons/[id]/             — Страница салона (SSR)
│   ├── bookings/                — Мои записи (клиент)
│   ├── profile/                 — Профиль пользователя
│   ├── favorites/               — Избранные мастера
│   ├── notifications/           — Центр уведомлений
│   ├── tickets/                 — Обращения в поддержку
│   ├── master/                  — Панель мастера (13 страниц)
│   │   ├── dashboard/           — Дашборд (KPI, графики)
│   │   ├── bookings/            — Записи + управление
│   │   ├── services/            — Услуги (CRUD, варианты, DnD)
│   │   ├── schedule/            — Расписание + исключения + отпуск
│   │   ├── portfolio/           — Портфолио (фото)
│   │   ├── profile/             — Профиль + vanity URL
│   │   ├── clients/             — CRM клиентов
│   │   ├── earnings/            — Доходы + CSV экспорт
│   │   ├── analytics/           — Аналитика мастера
│   │   ├── salon/               — Управление салоном
│   │   ├── subscription/        — Подписка
│   │   └── help/                — Помощь
│   ├── admin/                   — Панель администратора
│   │   ├── page.tsx             — Дашборд + статистика
│   │   ├── users/               — Пользователи (список + детальная)
│   │   ├── bookings/            — Все записи (SplitView)
│   │   ├── audit/               — Аудит лог
│   │   ├── payments/            — Платежи + транзакции
│   │   ├── payouts/             — Выплаты мастерам
│   │   ├── portfolio/           — Модерация портфолио
│   │   └── analytics/           — Аналитика (6 страниц)
│   ├── support/                 — Панель поддержки
│   │   ├── bookings/            — Записи
│   │   ├── users/               — Пользователи
│   │   ├── tickets/             — Тикеты (SplitView)
│   │   ├── payouts/             — Выплаты
│   │   └── analytics/           — Аналитика поддержки
│   ├── help-center/             — Публичный FAQ
│   ├── about/                   — О компании
│   └── ~offline/                — PWA offline fallback
├── components/
│   ├── layout/                  — PageContainer, PageHeader, TopBar, BottomNav,
│   │                              StickyActionBar, SplitViewLayout
│   ├── shared/                  — MasterCard, BookingCard, DataSurface,
│   │                              FilterDrawer, MobileDataCard, ReviewCard
│   ├── master/                  — Компоненты кабинета мастера
│   ├── admin/                   — AdminSidebar, аналитика (Line, Bar, Funnel, KPI)
│   ├── auth/                    — CountrySheet, TurnstileWidget, PhoneInput
│   ├── consent/                 — Управление согласиями (GDPR)
│   └── ui/                      — shadcn/ui (40+ примитивов)
├── features/                    — Feature-модули (auth, bookings, masters, home, help)
├── hooks/                       — React хуки (bookings, masters, reviews, auth, admin, support)
├── lib/
│   ├── axios.ts                 — Axios + Bearer + single-flight refresh
│   ├── api.ts                   — API методы (клиент/мастер, 100+ функций)
│   ├── admin-api.ts             — API методы (admin/support)
│   ├── routes.ts                — Host-routing (single source of truth)
│   ├── urls.ts                  — URL builders + cross-domain links
│   ├── analytics.ts             — Event tracking + PII guard
│   ├── server/                  — SSR data fetching + SEO metadata
│   └── ...                      — device-id, haptics, phone-countries, upload, consent
├── stores/
│   ├── auth.ts                  — Zustand: user, tokens, logout (persist)
│   └── city.ts                  — Zustand: выбранный город (persist)
├── types/
│   ├── api-generated.ts         — Auto-generated из OpenAPI
│   └── api.ts                   — Расширения и алиасы типов
├── middleware.ts                — Host routing, CSP, security headers
└── openapi.yaml                 — OpenAPI 3.1 схема (синхронизация с бэкендом)
```

---

## Маршрутизация и доступ

Маршрутизация определяется через `src/lib/routes.ts` — единый источник правды для всех 4 поддоменов.

| Домен | Префикс | Доступ | Описание |
|---|---|---|---|
| `qleex.com` | `/` | Все | Главная, каталог, профили мастеров |
| `qleex.com` | `/auth` | Неавторизованные | OTP-авторизация |
| `qleex.com` | `/bookings` | Авторизованные | Мои записи |
| `qleex.com` | `/profile` | Авторизованные | Профиль пользователя |
| `qleex.com` | `/favorites` | Авторизованные | Избранные мастера |
| `master.qleex.com` | `/master/*` | MASTER, ADMIN | Панель управления мастера |
| `admin.qleex.com` | `/admin/*` | ADMIN | Панель администратора |
| `support.qleex.com` | `/support/*` | SUPPORT, ADMIN | Панель поддержки |

---

## Авторизация

- **Phone/Email OTP**: ввод номера/email → одноразовый код → токены
- **Telegram Mini App**: `Telegram.WebApp.initData` → `POST /auth/telegram` → токены
- **Parallel accounts**: один телефон → CLIENT + MASTER (через `X-Registration-Context`)
- Токены хранятся в `localStorage` через Zustand persist
- Access token автоматически прикрепляется к каждому запросу (Axios interceptor)
- При 401 — single-flight auto-refresh, затем повтор всех queued запросов
- Device ID генерируется и передаётся при верификации
- Rate limit 429 — обрабатывается с уведомлением пользователю
- Cloudflare Turnstile CAPTCHA на странице авторизации

---

## Переменные окружения

| Переменная | По умолчанию | Описание |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080` | URL бэкенда |
| `NEXT_PUBLIC_CLIENT_HOST` | `localhost` | Хост клиентского поддомена |
| `NEXT_PUBLIC_MASTER_HOST` | `localhost` | Хост мастерского поддомена |
| `NEXT_PUBLIC_ADMIN_HOST` | `localhost` | Хост админского поддомена |
| `NEXT_PUBLIC_SUPPORT_HOST` | `localhost` | Хост поддержки |
| `NEXT_PUBLIC_CLIENT_URL` | `http://localhost:3000` | URL для cross-domain ссылок |
| `NEXT_PUBLIC_MASTER_URL` | `http://localhost:3000` | URL для cross-domain ссылок |
| `NEXT_PUBLIC_ADMIN_URL` | `http://localhost:3000` | URL для cross-domain ссылок |
| `NEXT_PUBLIC_SUPPORT_URL` | `http://localhost:3000` | URL для cross-domain ссылок |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | — | Cloudflare Turnstile (опционально) |
| `NEXT_PUBLIC_SENTRY_DSN` | — | Sentry DSN (опционально) |
| `SENTRY_AUTH_TOKEN` | — | Sentry auth для source maps |
| `NEXT_PUBLIC_GA` | — | Google Analytics ID (опционально) |

---

## Тесты

- **2213 unit тестов**, 296 тест-файлов (Vitest 4 + React Testing Library + MSW)
- **80 E2E тестов** (Playwright: chromium 31 + mobile-safari 31 + visual 18)
- **45-device visual regression** — от Galaxy S3 (320px) до 4K (3840px)
- CI: GitHub Actions (Node.js 22) — lint, typecheck, unit tests, E2E, secret scan, license check

---

## Docker

```bash
# Production build
docker build \
  --build-arg NEXT_PUBLIC_API_URL=https://api.qleex.com \
  --build-arg NEXT_PUBLIC_CLIENT_HOST=qleex.com \
  --build-arg NEXT_PUBLIC_MASTER_HOST=master.qleex.com \
  --build-arg NEXT_PUBLIC_ADMIN_HOST=admin.qleex.com \
  -t qleex-web .
docker run -p 3000:3000 qleex-web
```

Multi-stage build: `node:22-alpine` → standalone Next.js output → ~400MB image.

---

## PWA

- Installable progressive web app с offline fallback
- Per-subdomain manifest (`manifest.webmanifest`, `manifest-master.webmanifest`)
- Service worker: cache-first для статики, network-first для страниц, stale-while-revalidate для изображений
- Push notifications через Web Push API

---

## OpenAPI / Swagger

Фронтенд синхронизируется с бэкендом через OpenAPI codegen:

1. `npm run gen:schema` — скачать `openapi.yaml` с запущенного бэкенда
2. `npm run gen:api` — сгенерировать `src/types/api-generated.ts`
3. CI guard: `check:api-sync` проверяет что типы не разошлись со схемой
4. CI guard: `check:api-changelog` требует обновления `CHANGELOG_API.md` при изменении схемы

---

## Лицензия

Proprietary. © 2026 Qleex. See [LICENSE](LICENSE).
