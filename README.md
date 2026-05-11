# Qleex Web

**Current version: `1.4.1`** ([CHANGELOG](CHANGELOG.md))

[![Frontend CI](https://github.com/qleex-git/qleex-web/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/qleex-git/qleex-web/actions/workflows/frontend-ci.yml)

Next.js 16 фронтенд для платформы записи к бьюти-мастерам.
Работает как веб-сайт и как Telegram Mini App.
Обслуживает 4 поддомена: `qleex.com` (клиент), `master.qleex.com` (мастер), `admin.qleex.com` (админ), `support.qleex.com` (поддержка).

**Количественно (2026-05):** 88 страниц App Router · 337 тест-файлов · 2888+ unit-тестов · 21 E2E spec · 45-device visual regression matrix.

---

## Содержание

- [Что нового (May 2026)](#что-нового-may-2026)
- [Стек](#стек)
- [Быстрый старт](#быстрый-старт)
- [Структура](#структура)
- [Маршрутизация и доступ](#маршрутизация-и-доступ)
- [Авторизация](#авторизация)
- [Переменные окружения](#переменные-окружения)
- [Тесты](#тесты)
- [Docker](#docker)
- [PWA](#pwa)
- [OpenAPI / Swagger](#openapi--swagger)
- [Лицензия](#лицензия)

---

## Что нового (May 2026)

| Дата | Что | Где |
|---|---|---|
| 2026-05-11 | **Legal Sprint Tier 3 закрыт** — `e2e/signup-acceptance.spec.ts` (Guardrail 3 devtools-bypass) + `e2e/a11y/legal-pages.spec.ts` (9 routes WCAG 2.1 AA) + `useAuthFlow.test.ts` (marketingOptIn regression × 5) | `e2e/`, `src/hooks/__tests__/` |
| 2026-05-11 | **Cookie management в `/settings/privacy`** — закрывает promise из `/legal/cookies` §3. `ConsentBanner` rendering gate расширен (открывается по `preferencesOpen=true`). Per-category статус + кнопка "Изменить настройки" | `src/app/settings/privacy/page.tsx`, `src/components/consent/ConsentBanner.tsx` |
| 2026-05-11 | **OpenAPI regen** — V39 demographics в `UserDto` (gender required, birthDate?, ageDeclaredAt?) + 240 lines drift sync (FNS partner, fee promotion, city detection, legal acceptances) | `src/openapi.json`, `src/types/api-generated.ts`, `CHANGELOG_API.md` |
| 2026-05-11 | **Social Proof chip на MasterCard** — Booking.com-style "Онлайн / Был активен N мин назад / В избранном у N человек" с правильной русской pluralization. 26 vitest cases | `src/components/shared/SocialProofChip.tsx` |
| 2026-05-11 | **format.ts consolidation** — `formatLastActive` (3 копии) + `initials` (несколько копий) + `formatDateLong/Short` → центральный shared export. ProfileHero + useMasterProfileData теперь импортируют из `@/lib/format` | `src/lib/format.ts` |
| 2026-05-08 | **/master/fns-partner page** — onboarding мастера для ФНС НПД "Мой налог" + permissions disclosure + stub-mode disclaimer. 7 vitest cases | `src/app/master/fns-partner/page.tsx` |
| 2026-05-08 | **InnVerifiedBadge** — «Самозанятый/ИП/ООО · ИНН подтверждён ФНС» chip на master profile (рендерится при `innVerified=true`) | `src/components/shared/InnVerifiedBadge.tsx` |
| 2026-05-08 | **/master/signup wizard** — НПД/ИП/ООО + ИНН declaration с DaData address suggest hook (server-side proxy) | `src/app/master/signup/page.tsx` |
| 2026-05 | **Legal infrastructure** — `LegalAcceptanceCheckboxes` (4 mandatory + marketing opt-in), `DemographicsStep` (gender + 18+ floor), `LegalFooter` (operator из `/actuator/info`), `ReacceptanceModal` (152-ФЗ ст.9 version bump), `BookingStepConfirm` (ЗоЗПП ст.10 + 152-ФЗ ст.6 transfer-consent) | `src/components/{auth,legal}/`, `src/features/legal/` |
| 2026-05 | **Public legal pages** — `/legal` index + cookies/refunds/pd-consent/master-terms + 289-ФЗ ranking-policy/dispute-procedure + переписанные /privacy и /terms | `src/app/legal/`, `src/features/legal/` |
| 2026-05-05 | **Offline Settlement Mode** v1.3.0 — `NEXT_PUBLIC_PAYMENTS_ENABLED=false` гейтит payment UI, рев `app.payouts.enabled` для master earnings | `src/lib/payment-visibility.ts` |

См. полный список изменений в [CHANGELOG.md](CHANGELOG.md) и API-изменения в [CHANGELOG_API.md](CHANGELOG_API.md).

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
npm test                      # 2888+ unit тестов (Vitest 4)
npm run lint                  # ESLint, --max-warnings=0
npx tsc --noEmit              # TypeScript type check
npm run build                 # production build (Turbopack)
npm run test:e2e              # 21 E2E spec (Playwright)
npm run test:e2e:visual       # visual regression (45 устройств)
npm run build:analyze         # анализ бандла + size-limit budgets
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
├── app/                         — Next.js App Router (88 страниц)
│   ├── page.tsx                 — Главная
│   ├── auth/                    — OTP-авторизация (телефон/email/TMA) + legal acceptance + demographics
│   ├── masters/                 — Каталог + профиль мастера + запись
│   ├── m/[slug]/                — Vanity URL (SSR)
│   ├── salons/[id]/             — Страница салона (SSR)
│   ├── bookings/                — Мои записи (клиент)
│   ├── profile/                 — Профиль пользователя (+ /edit с gender/birthDate)
│   ├── favorites/               — Избранные мастера
│   ├── notifications/           — Центр уведомлений
│   ├── tickets/                 — Обращения в поддержку
│   ├── settings/
│   │   └── privacy/             — Конфиденциальность (export + delete + cookie management)
│   ├── legal/                   — Публичные правовые документы
│   │   ├── page.tsx             — Index
│   │   ├── cookies/             — Cookie policy (152-ФЗ basis)
│   │   ├── refunds/             — ЗоЗПП ст.32 (актуальные расходы)
│   │   ├── pd-consent/          — 152-ФЗ ст.9 отдельное согласие
│   │   ├── master-terms/        — НПД/ИП/ООО + 422-ФЗ + 54-ФЗ позиция
│   │   ├── ranking-policy/      — 289-ФЗ ст.13 (с 01.10.2026)
│   │   └── dispute-procedure/   — 289-ФЗ ст.13 (15+15 SLA)
│   ├── terms/                   — Пользовательское соглашение (266-ФЗ unbundle)
│   ├── privacy/                 — Политика конфиденциальности (ст.18.1 ч.2 + ст.14+17)
│   ├── master/                  — Панель мастера (15 страниц)
│   │   ├── dashboard/           — Дашборд (KPI, графики)
│   │   ├── bookings/            — Записи + управление
│   │   ├── services/            — Услуги (CRUD, варианты, DnD)
│   │   ├── schedule/            — Расписание + исключения + отпуск
│   │   ├── portfolio/           — Портфолио (фото)
│   │   ├── profile/             — Профиль + vanity URL
│   │   ├── clients/             — CRM клиентов
│   │   ├── earnings/            — Доходы + CSV экспорт
│   │   ├── analytics/           — Аналитика мастера
│   │   ├── payouts/             — Выплаты мастеру
│   │   ├── packages/            — Пакеты услуг
│   │   ├── salon/               — Управление салоном
│   │   ├── signup/              — Wizard НПД/ИП/ООО + ИНН (Sprint 4)
│   │   ├── fns-partner/         — Onboarding "Мой налог" (ФНС НПД)
│   │   └── help/                — Помощь
│   ├── admin/                   — Панель администратора
│   │   ├── page.tsx             — Дашборд + статистика
│   │   ├── users/               — Пользователи (список + детальная)
│   │   ├── bookings/            — Все записи (SplitView)
│   │   ├── audit/               — Аудит лог
│   │   ├── payments/            — Платежи + транзакции
│   │   ├── payouts/             — Выплаты мастерам
│   │   ├── portfolio/           — Модерация портфолио
│   │   └── analytics/           — Аналитика (6 страниц + fee promotion)
│   ├── support/                 — Панель поддержки
│   ├── help-center/             — Публичный FAQ
│   ├── about/                   — О компании
│   └── ~offline/                — PWA offline fallback
├── components/
│   ├── layout/                  — PageContainer, PageHeader, TopBar, BottomNav,
│   │                              StickyActionBar, SplitViewLayout, LegalFooter
│   ├── shared/                  — MasterCard, BookingCard, DataSurface,
│   │                              FilterDrawer, MobileDataCard, ReviewCard,
│   │                              SocialProofChip (T6-1), InnVerifiedBadge
│   ├── master/                  — Компоненты кабинета мастера
│   ├── admin/                   — AdminSidebar, аналитика (Line, Bar, Funnel, KPI)
│   ├── auth/                    — CountrySheet, TurnstileWidget, PhoneInput,
│   │                              LegalAcceptanceCheckboxes, DemographicsStep
│   ├── booking/                 — BookingStepConfirm (ЗоЗПП ст.10 + 152-ФЗ transfer-consent)
│   ├── consent/                 — ConsentBanner + ConsentGatedAnalytics (per-category)
│   ├── legal/                   — LegalFooter + ReacceptanceModal (152-ФЗ ст.9 version bump)
│   └── ui/                      — shadcn/ui (40+ примитивов)
├── features/                    — Feature-модули (auth, bookings, masters, home, help, legal)
├── hooks/                       — React хуки (bookings, masters, reviews, auth, admin, useConsent, useLegalInfo)
├── lib/
│   ├── axios.ts                 — Axios + Bearer + single-flight refresh
│   ├── api/                     — Domain-split API клиенты (legal, masters, bookings, fns, ...)
│   ├── admin-api.ts             — API методы (admin/support)
│   ├── routes.ts                — Host-routing (single source of truth)
│   ├── urls.ts                  — URL builders + cross-domain links
│   ├── analytics.ts             — Event tracking + PII guard
│   ├── consent-api.ts + consent-sync.ts — Consent state writes
│   ├── format.ts                — formatKopecks/Phone/NextSlot/LastActive/DateLong/DateShort + pluralizeDays + initials (consolidated)
│   ├── payment-visibility.ts    — Single source of truth для payments-OFF UI gating
│   ├── server/                  — SSR data fetching + SEO metadata + BFF routes (session/refresh/dadata)
│   └── ...                      — device-id, haptics, phone-countries, upload, marketing-sinks
├── stores/
│   ├── auth.ts                  — Zustand: user, tokens, logout (persist)
│   ├── consent.ts + consent-ui.ts — Zustand: consent decisions + banner UI state
│   └── city.ts                  — Zustand: выбранный город (persist)
├── types/
│   ├── api-generated.ts         — Auto-generated из OpenAPI
│   └── api.ts                   — Расширения и алиасы типов
├── middleware.ts                — Host routing, CSP, security headers, JWT shape validation
└── openapi.json                 — OpenAPI 3.1 схема (canonical, sorted, byte-identical с backend dump)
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

- **2888+ unit тестов**, 337 тест-файлов (Vitest 4 + React Testing Library + MSW)
- **21 E2E spec** (Playwright: chromium + mobile-safari + visual + a11y)
- **45-device visual regression** — от Galaxy S3 (320px) до 4K (3840px)
- **Notable test suites:**
  - `signup-acceptance.spec.ts` — Guardrail 3 (devtools-bypass), 3 cases
  - `e2e/a11y/legal-pages.spec.ts` — WCAG 2.1 AA × 9 public legal routes
  - `useAuthFlow.test.ts` — 17 cases incl. 5 marketingOptIn regression guards (38-ФЗ ст.18)
  - `SocialProofChip.test.tsx` — 26 cases incl. русская pluralization matrix
  - `ConsentBanner.test.tsx` — 7 cases incl. re-open from `/settings/privacy`
- CI: GitHub Actions (Node.js 22) — lint, typecheck, unit tests, E2E, secret scan, license check, OpenAPI sync guard, API changelog guard, size-limit budgets, Lighthouse-on-PR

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
