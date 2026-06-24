# Qleex Web

**Current version: `1.5.0`** ([CHANGELOG](CHANGELOG.md))

[![Frontend CI](https://github.com/qleex-git/qleex-web/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/qleex-git/qleex-web/actions/workflows/frontend-ci.yml)

Next.js 16 фронтенд для платформы записи к бьюти-мастерам.
Работает как веб-сайт и как Telegram Mini App.
Обслуживает 4 поддомена: `qleex.com` (клиент), `master.qleex.com` (мастер), `admin.qleex.com` (админ), `support.qleex.com` (поддержка).

**Количественно (2026-06):** 129 страниц App Router · 437 тест-файлов · 3400+ unit-тестов · 23 E2E spec · 45-device visual regression matrix (320px → 3840px).

---

## Содержание

- [Что нового (June 2026)](#что-нового-june-2026)
- [Что нового (May 2026)](#что-нового-may-2026)
- [Стек](#стек)
- [Быстрый старт](#быстрый-старт)
- [Структура](#структура)
- [Маршрутизация и доступ](#маршрутизация-и-доступ)
- [Авторизация](#авторизация)
- [Переменные окружения](#переменные-окружения)
- [Фича-флаги](#фича-флаги)
- [Тесты](#тесты)
- [Docker](#docker)
- [PWA](#pwa)
- [OpenAPI / Swagger](#openapi--swagger)
- [Лицензия](#лицензия)

---

## Что нового (June 2026)

Консолидированный июньский релиз `1.5.0` (release-please CI лежал с мая — релиз
нарезан вручную). Большинство нового — за **default-OFF** фича-флагами
(`NEXT_PUBLIC_*`, см. [Фича-флаги](#фича-флаги)), включение требует пересборки FE.
Полный лог — `git log v1.4.1..v1.5.0`.

| Тема | Что | Где |
|---|---|---|
| **Финмодуль мастера** | `/master/finance` — P&L-водопад + MoM-бейджи, CRUD расходов, журнал «Касса» (drill-down с P&L-строки → отфильтрованная касса), 12-мес спарклайн чистой прибыли, occupancy-KPI, CSV-экспорт. Флаг `NEXT_PUBLIC_FINANCE_ENABLED` | `src/app/master/finance/`, `src/components/master/finance/` |
| **ЗП салона** | `/master/payroll` — схемы оплаты сотрудников + расчётные ведомости (только владелец салона). Флаг `NEXT_PUBLIC_PAYROLL_ENABLED` | `src/app/master/payroll/` |
| **Склад** | `/master/inventory` — вкладки Склад · Движения (леджер) · Приёмка (weighted-average) · Поставщики; Себестоимость/Маржа в аналитике. Флаг `NEXT_PUBLIC_INVENTORY_ENABLED` | `src/app/master/inventory/`, `src/components/master/clients/` |
| **Календарь (off-platform CRM)** | «Новая запись» + редактируемая дата + офлайн-клиент name-first/phone-optional (STUB); «Дублировать запись»; пин ближайшего свободного слота; слитый экран дата+слот (auth только на выборе слота); drag-resize длительности; walk-in/combo. Флаги `NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED`, `NEXT_PUBLIC_STUB_CLAIM_ENABLED` | `src/app/master/calendar/`, `src/components/master/calendar/` |
| **⌘K палитра** | Command-palette быстрой навигации по кабинету мастера (⌘K / Ctrl+K, строка «Поиск… ⌘K» в сайдбаре) | `src/components/master/CommandPalette.tsx` |
| **Очередь / waitlist** | Панель «Очередь» в календаре мастера + «встать в очередь» у клиента на полном дне + «Предложить свободный слот». Флаг `NEXT_PUBLIC_WAITLIST_ENABLED` | `src/app/master/calendar/`, `src/components/master/calendar/` |
| **Demand heatmap** | `/master/demand` — сетка плотности записей + пик-инсайт. Флаг `NEXT_PUBLIC_DEMAND_ENABLED` | `src/app/master/demand/` |
| **Calendar-sync** | `/master/calendar-sync` — «Внешние календари» (CalDAV: Yandex 360 / Apple / generic) connect-UI. Флаг `NEXT_PUBLIC_CALENDAR_SYNC_ENABLED` | `src/app/master/calendar-sync/` |
| **Повторяющиеся перерывы** | Секция «Повторяющиеся перерывы» на `/master/schedule` + bulk-apply «копировать часы на все дни / будни». Флаг `NEXT_PUBLIC_RECURRING_BREAKS_ENABLED` (bulk-apply — без флага) | `src/app/master/schedule/` |
| **AI-контент-студия** | `/master/content` — генератор подписей + QR. Флаг `NEXT_PUBLIC_CONTENT_ENABLED` | `src/app/master/content/`, `src/components/master/ContentStudio.tsx` |
| **Налоговая копилка** | `/master/tax` — карточка резерва НПД + потолок + переключатель НПД. Флаг `NEXT_PUBLIC_TAX_ENABLED` | `src/app/master/tax/` |
| **Абонементы (cash)** | «Выдать абонемент» на CRM-карточке клиента (наличный пакет вне платёжного рельса). Флаг `NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED` | `src/components/master/clients/`, `src/app/master/packages/` |
| **Импорт базы** | `/master/clients/import` — визард CSV/vCard/xlsx → dry-run превью → commit → revert + «Вся база» (unmasked-экспорт, step-up). Флаг `NEXT_PUBLIC_CLIENT_IMPORT_ENABLED` | `src/app/master/clients/import/` |
| **Pair-chat** | «Написать» клиенту напрямую из CRM-карточки (bookingless). Флаг `NEXT_PUBLIC_PAIR_CHAT_ENABLED` | `src/app/master/chats/`, `src/app/master/team-chat/` |
| **«Вы [имя]?» claim** | Plate при phone-OTP регистрации, когда номер совпал с off-platform записью мастера → merge его записей. Флаг `NEXT_PUBLIC_STUB_CLAIM_ENABLED` | `src/app/auth/` |
| **Бейдж надёжности** | No-show reliability бейдж на CRM-карточке + в дуп-пикере walk-in (deposit-risk). BE-gated `app.deposit.risk.enabled` | `src/components/master/clients/ClientCardSheet.tsx` |
| **Reviews** | Summary-header + фильтр «без ответа» на `/master/reviews`; публичный `/reviews` showcase (реальные модерированные отзывы с masked-именами). Флаг `NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED` | `src/app/master/reviews/`, `src/app/reviews/` |
| **Admin «Разблокировать»** | Action для BLOCKED-профилей мастеров + унифицированный master/user profile-hub, аудит-UX, moderation-queue, email-кампании | `src/app/admin/` |
| **Share** | Service-scoped share-ссылки (`/m/{slug}?source=shared&serviceId=`) + `ServiceShareButton` на `/master/services` | `src/components/master/ServiceShareButton.tsx` |
| **Win-back** | Панель «Возврат клиентов» + rebook-at-checkout nudge | `src/app/master/win-back/` |
| **SEO** | IndexNow-интеграция (активный пинг краулеров) + landing-страницы категория/город/город×категория (`/categories/[slug]`, `/[citySlug]/[categorySlug]`, `/business`) + sitemap | `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/categories/`, `src/app/[citySlug]/` |
| **Geo** | GPS-автоопределение города по умолчанию ON + анонимный reverse-geocode + address-fallback «Маршрут» | `src/lib/features.ts`, `src/components/location/` |
| **ProfileSetup / onboarding** | Lead-by-the-hand онбординг мастера + profile-setup карточка + DRAFT-флоу | `src/app/master/onboarding/`, `src/components/master/ProfileSetupCard.tsx` |
| **Багфиксы** | Stale calendar-note после edit (пропущенная инвалидация); silent favorite-undo desync; сайдбар не скроллится сам в себе; analytics `staleTime` (нет refetch-шторма); chat img-src `https?:` guard; `axios.isAxiosError` вместо непроверенных cast; OpenAPI-реген + дрейф-фиксы | разное |

См. полный список в [CHANGELOG.md](CHANGELOG.md) (раздел `[1.5.0]`) и API-изменения в [CHANGELOG_API.md](CHANGELOG_API.md).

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
npm test                      # 3400+ unit тестов (Vitest 4)
npm run lint                  # ESLint, --max-warnings=0
npx tsc --noEmit              # TypeScript type check
npm run build                 # production build (Turbopack)
npm run test:e2e              # 23 E2E spec (Playwright)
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
├── app/                         — Next.js App Router (129 страниц)
│   ├── page.tsx                 — Главная
│   ├── auth/                    — OTP-авторизация (телефон/email/TMA/magic-link) + legal acceptance + demographics + «Вы [имя]?» claim
│   ├── masters/                 — Каталог + профиль мастера + запись
│   ├── m/[slug]/                — Vanity URL (SSR) + service-scoped share (?source=shared&serviceId=)
│   ├── salons/[id]/             — Страница салона (SSR)
│   ├── categories/[slug]/       — SEO landing: категория услуг
│   ├── [citySlug]/[categorySlug]/ — SEO landing: город × категория
│   ├── business/                — SEO landing для мастеров/салонов
│   ├── reviews/                 — Публичный showcase отзывов (NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED)
│   ├── chats/                   — Чаты (клиент ↔ мастер)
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
│   ├── master/                  — Панель мастера (37 страниц; многое за флагами — см. ниже)
│   │   ├── dashboard/           — Дашборд (KPI, графики)
│   │   ├── onboarding/          — Lead-by-the-hand онбординг + DRAFT-флоу
│   │   ├── calendar/            — Календарь записей + off-platform walk-in + waitlist «Очередь»
│   │   ├── calendar-sync/       — «Внешние календари» CalDAV connect (NEXT_PUBLIC_CALENDAR_SYNC_ENABLED)
│   │   ├── bookings/            — Записи + управление
│   │   ├── services/            — Услуги (CRUD, варианты, DnD) + ServiceShareButton
│   │   ├── schedule/            — Расписание + исключения + отпуск + повторяющиеся перерывы + bulk-apply
│   │   ├── portfolio/           — Портфолио (фото)
│   │   ├── profile/             — Профиль + vanity URL (+ /security, /privacy, /notifications)
│   │   ├── clients/             — CRM клиентов (+ /import визард)
│   │   ├── inventory/           — Склад · Движения · Приёмка · Поставщики (NEXT_PUBLIC_INVENTORY_ENABLED)
│   │   ├── finance/             — P&L + MoM + расходы + касса + спарклайн + CSV (NEXT_PUBLIC_FINANCE_ENABLED)
│   │   ├── payroll/             — ЗП салона (только владелец, NEXT_PUBLIC_PAYROLL_ENABLED)
│   │   ├── tax/                 — Налоговая копилка НПД (NEXT_PUBLIC_TAX_ENABLED)
│   │   ├── content/            — AI-контент-студия (NEXT_PUBLIC_CONTENT_ENABLED)
│   │   ├── demand/              — Demand heatmap (NEXT_PUBLIC_DEMAND_ENABLED)
│   │   ├── analytics/           — Аналитика мастера (+ Себест./Маржа)
│   │   ├── reviews/             — Отзывы + summary-header + фильтр «без ответа»
│   │   ├── win-back/            — «Возврат клиентов» (retention)
│   │   ├── promote/             — Продвижение + share-ассеты + QR
│   │   ├── chats/ + team-chat/  — Чаты с клиентами + командный чат салона (pair-chat за флагом)
│   │   ├── packages/            — Пакеты услуг (+ ручная выдача абонементов)
│   │   ├── payouts/             — Выплаты мастеру
│   │   ├── salon/               — Управление салоном (+ /[id])
│   │   ├── signup/              — Wizard НПД/ИП/ООО + ИНН (Sprint 4)
│   │   ├── fns-partner/         — Onboarding "Мой налог" (ФНС НПД)
│   │   ├── tickets/             — Обращения мастера в поддержку
│   │   ├── notifications/       — Уведомления мастера
│   │   └── help/                — Помощь
│   ├── admin/                   — Панель администратора (32 страницы)
│   │   ├── page.tsx             — Дашборд + статистика
│   │   ├── users/               — Пользователи (список + /[id]) + «Разблокировать»
│   │   ├── bookings/            — Все записи (SplitView)
│   │   ├── moderation/          — Модерация профилей мастеров (queue + under-review)
│   │   ├── abuse-reports/       — Жалобы / abuse-reports
│   │   ├── access-review/       — Ревью доступов
│   │   ├── staff/               — Управление персоналом
│   │   ├── audit/               — Аудит лог + in-profile activity
│   │   ├── payments/            — Платежи + транзакции
│   │   ├── payouts/             — Выплаты мастерам (+ /[id])
│   │   ├── email-campaigns/     — Email-кампании (список + /new + /[id])
│   │   ├── location-quality/    — Качество геоданных
│   │   └── analytics/           — Аналитика (14 страниц: revenue, funnel, trust-safety, geographic, …)
│   ├── support/                 — Панель поддержки
│   ├── help-center/             — Публичный FAQ
│   ├── about/                   — О компании
│   └── ~offline/                — PWA offline fallback
├── components/
│   ├── layout/                  — PageContainer, PageHeader, TopBar, BottomNav,
│   │                              StickyActionBar, SplitViewLayout, LegalFooter
│   ├── shared/                  — MasterCard, BookingCard, DataSurface,
│   │                              FilterDrawer, MobileDataCard, ReviewCard,
│   │                              SocialProofChip, InnVerifiedBadge
│   ├── master/                  — Компоненты кабинета мастера: calendar/, clients/, analytics/,
│   │                              dashboard/, finance/, CommandPalette (⌘K), ContentStudio,
│   │                              ProfileSetupCard, ServiceShareButton, StyledQr, TimeBlockSheet
│   ├── admin/                   — AdminSidebar, аналитика (Line, Bar, Funnel, KPI)
│   ├── auth/                    — CountrySheet, TurnstileWidget, PhoneInput,
│   │                              LegalAcceptanceCheckboxes, DemographicsStep
│   ├── booking/                 — BookingStepConfirm (ЗоЗПП ст.10 + 152-ФЗ transfer-consent)
│   ├── consent/                 — ConsentBanner + ConsentGatedAnalytics (per-category)
│   ├── legal/                   — LegalFooter + ReacceptanceModal (152-ФЗ ст.9 version bump)
│   ├── location/               — Карты, picker адреса, GPS/route deep-link чипы
│   ├── salon/                   — Компоненты салона
│   ├── profile/                 — Профиль пользователя
│   ├── permissions/             — Disclosure разрешений (geo / push)
│   ├── seo/ + email/            — JSON-LD / breadcrumbs + email-превью
│   └── ui/                      — shadcn/ui примитивы
├── features/                    — Feature-модули (auth, bookings, masters, master-profile, home, landing, business, reviews, help, help-center, about, legal)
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
│   ├── features.ts              — Продуктовые фича-флаги (NEXT_PUBLIC_*_ENABLED, build-time)
│   ├── server/                  — SSR data fetching + SEO metadata + BFF routes (session/refresh/dadata)
│   └── ...                      — device-id, haptics, phone-countries, upload, marketing-sinks, qr/, seo/, location/
├── stores/
│   ├── auth.ts + auth-sheet.ts  — Zustand: user, tokens, logout (persist) + auth-sheet UI
│   ├── consent.ts + consent-ui.ts — Zustand: consent decisions + banner UI state
│   ├── city.ts                  — Zustand: выбранный город (persist)
│   └── useRecentAddresses.ts    — Zustand: недавние адреса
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
| `qleex.com` | `/categories/*`, `/[citySlug]/*`, `/business` | Все | SEO landing (категория / город / город×категория) |
| `qleex.com` | `/reviews` | Все | Публичный showcase отзывов (за флагом) |
| `qleex.com` | `/auth` | Неавторизованные | OTP / magic-link авторизация |
| `qleex.com` | `/bookings` | Авторизованные | Мои записи |
| `qleex.com` | `/chats` | Авторизованные | Чаты с мастерами |
| `qleex.com` | `/profile` | Авторизованные | Профиль пользователя |
| `qleex.com` | `/favorites` | Авторизованные | Избранные мастера |
| `master.qleex.com` | `/master/*` | MASTER, ADMIN | Панель управления мастера |
| `admin.qleex.com` | `/admin/*` | ADMIN | Панель администратора |
| `support.qleex.com` | `/support/*` | SUPPORT, ADMIN | Панель поддержки |

---

## Авторизация

- **Email OTP**: ввод email → одноразовый код → токены (always-on fallback)
- **Phone OTP**: за флагом `NEXT_PUBLIC_PHONE_AUTH_ENABLED` (default OFF — таб скрыт, `PhoneInput` dynamic-imported за флагом). Бэкенд `/auth/phone/*` 404-ит при `app.auth.phone.enabled=false`
- **Magic-link**: «Войти по ссылке на email» + `/auth/magic` за `NEXT_PUBLIC_MAGIC_LINK_ENABLED` (CLIENT/MASTER only)
- **Telegram Mini App**: `Telegram.WebApp.initData` → `POST /auth/telegram` → токены (авто-вход в TMA; веб-кнопка Telegram-входа за `NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED`)
- **«Вы [имя]?» claim**: при phone-OTP регистрации совпадение номера с off-platform записью мастера → merge записей (`NEXT_PUBLIC_STUB_CLAIM_ENABLED`)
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
| `NEXT_PUBLIC_GA4_ID` | — | Google Analytics 4 ID (опционально) |
| `NEXT_PUBLIC_TILE_STYLE_URL` | — | URL стиля карты (MapLibre, опционально) |
| `API_INTERNAL_URL` | — | Server-only URL бэкенда для BFF/SSR (trust boundary; **без** `NEXT_PUBLIC_`) |
| `DADATA_TOKEN` | — | Server-only токен DaData для proxy подсказок адресов |

> Продуктовые фича-флаги (`NEXT_PUBLIC_*_ENABLED`) вынесены в отдельную секцию — см. [Фича-флаги](#фича-флаги). Все они build-time; развёрнутые значения проверяются через `GET /api/runtime-config`.

---

## Фича-флаги

Все продуктовые флаги — **build-time** (`NEXT_PUBLIC_*`), читаются в `src/lib/features.ts`.
Изменение значения требует **пересборки FE** — это НЕ runtime kill-switch; серверный
kill-switch у большинства фич отдельный (бэкенд-флаг `app.*`, обычно 404-ит эндпоинт).
Оба слоя нужно флипать вместе. Развёрнутые значения видны через `GET /api/runtime-config`.

| Флаг | По умолч. | Что гейтит | Серверный парный флаг |
|---|---|---|---|
| `NEXT_PUBLIC_PAYMENTS_ENABLED` | OFF | весь платёжный UI (Offline Settlement Mode) | `app.payments.enabled` |
| `NEXT_PUBLIC_FULL_CARD_ENABLED` | OFF | выбор режима оплаты FULL_CARD | — |
| `NEXT_PUBLIC_PHONE_AUTH_ENABLED` | OFF | таб phone-OTP во всех 4 auth-флоу | `app.auth.phone.enabled` |
| `NEXT_PUBLIC_PHONE_MANAGEMENT_ENABLED` | OFF | добавить/сменить телефон в `/profile/security` | `app.phone.management.enabled` |
| `NEXT_PUBLIC_MAGIC_LINK_ENABLED` | OFF | «Войти по ссылке на email» + `/auth/magic` | `app.auth.magic-link.enabled` |
| `NEXT_PUBLIC_IDENTITY_MANAGEMENT_ENABLED` | OFF | секция «Подключённые сервисы» | `app.identity.management.enabled` |
| `NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED` | OFF | строки Google/Apple + их SDK | — |
| `NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED` | OFF | веб-кнопка Telegram-входа/привязки | — |
| `NEXT_PUBLIC_TELEGRAM_NOTIFICATIONS_ENABLED` | OFF | строка Telegram-канала уведомлений | — |
| `NEXT_PUBLIC_PUSH_ENABLED` | OFF | строка push-канала уведомлений | — |
| `NEXT_PUBLIC_PAIR_CHAT_ENABLED` | OFF | «Написать» клиенту из CRM (bookingless) | `app.chat.pair-chat.enabled` |
| `NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED` | OFF | walk-in «без телефона» (STUB) | `app.clients.stub-contacts.enabled` |
| `NEXT_PUBLIC_STUB_CLAIM_ENABLED` | OFF | plate «Вы [имя]?» при регистрации | `app.clients.stub-claim.enabled` |
| `NEXT_PUBLIC_CLIENT_IMPORT_ENABLED` | OFF | `/master/clients/import` визард | `app.clients.import.enabled` |
| `NEXT_PUBLIC_INVENTORY_ENABLED` | OFF | `/master/inventory` + маржа в аналитике | `app.inventory.enabled` |
| `NEXT_PUBLIC_FINANCE_ENABLED` | OFF | `/master/finance` (P&L/касса/расходы) | `app.finance.expenses.enabled` |
| `NEXT_PUBLIC_PAYROLL_ENABLED` | OFF | `/master/payroll` (ЗП салона) | `app.finance.payroll.enabled` |
| `NEXT_PUBLIC_TAX_ENABLED` | OFF | `/master/tax` (налоговая копилка) | `app.tax.enabled` |
| `NEXT_PUBLIC_CONTENT_ENABLED` | OFF | `/master/content` (AI-контент-студия) | `app.content.enabled` |
| `NEXT_PUBLIC_DEMAND_ENABLED` | OFF | `/master/demand` (demand heatmap) | `app.demand.enabled` |
| `NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED` | OFF | «Выдать абонемент» (cash) на CRM-карточке | `app.packages.manual-issue.enabled` |
| `NEXT_PUBLIC_CALENDAR_SYNC_ENABLED` | OFF | `/master/calendar-sync` (CalDAV) | `app.calendarsync.enabled` |
| `NEXT_PUBLIC_WAITLIST_ENABLED` | OFF | UI «Очередь» + «встать в очередь» | `app.waitlist.enabled` (бэк по умолч. ON) |
| `NEXT_PUBLIC_RECURRING_BREAKS_ENABLED` | OFF | повторяющиеся перерывы в `/schedule` | `app.scheduling.recurring-breaks.enabled` |
| `NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED` | OFF | публичный `/reviews` showcase | — |
| `NEXT_PUBLIC_ROUTE_ADDRESS_FALLBACK` | **ON** | «Маршрут» по текстовому адресу (без координат) | — |
| `NEXT_PUBLIC_GPS_CITY_DETECT` | **ON** | активное GPS-определение города | — |
| `NEXT_PUBLIC_GEO_AUTO_DETECT_ENABLED` | **ON** | пассивное IP-определение города | — |

> Бейдж надёжности клиента (deposit-risk) — без отдельного FE-флага; управляется
> бэкендом `app.deposit.risk.enabled` (FE рендерит то, что отдаёт сервер).

---

## Тесты

- **3400+ unit тестов**, 437 тест-файлов (Vitest 4 + React Testing Library + MSW)
- **23 E2E spec** (Playwright: chromium + mobile-safari + mobile-se + visual + a11y/accessibility)
- **45-device visual regression** — от Galaxy S3 (320px) до 4K (3840px), фикстуры в `e2e/fixtures/responsive.ts`
- **Notable test suites:**
  - `e2e/signup-acceptance.spec.ts` — Guardrail 3 (devtools-bypass)
  - `e2e/a11y/legal-pages.spec.ts` — WCAG 2.1 AA × public legal routes
  - `e2e/auth-email-only.spec.ts` / `e2e/auth-consent-split.spec.ts` — email-first auth + split-consent
  - `e2e/operator-workflows.spec.ts` — admin/support операторские флоу
  - `useAuthFlow.test.ts` — marketingOptIn regression guards (38-ФЗ ст.18)
  - `SocialProofChip.test.tsx` — русская pluralization matrix
  - `ConsentBanner.test.tsx` — re-open from `/settings/privacy`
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
