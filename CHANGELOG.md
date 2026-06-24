# Changelog

All notable changes to the Qleex frontend are documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

_No unreleased changes._

---

## [1.5.0](https://github.com/qleex-git/qleex-web/compare/v1.4.1...v1.5.0) (2026-06-25)

Consolidated June release (release-please CI was down since May — manual cut).
Highlights below; full detail in the git log `v1.4.1..v1.5.0`.

### Features

- **Master finance page** (`/master/finance`) — P&L waterfall + MoM badges, expenses CRUD,
  «касса» journal, 12-month net-profit sparkline, drill-down, occupancy KPI, CSV export.
- **Payroll page** (`/master/payroll`, salon-gated) and **Склад** tabs — inventory, movements
  ledger, «Приёмка» (weighted-average receive), suppliers.
- **Calendar** — «Новая запись» button + editable date + name-first/phone-optional live offline
  client; «Дублировать запись»; nearest-free-slot pin; merged date+slot booking screen.
- **⌘K command palette**; **demand heatmap**; **calendar-sync** («Внешние календари») UI;
  recurring-breaks UI; public `/reviews` showcase; «Разблокировать» admin action; bulk-apply
  schedule hours; service-scoped share links; AI-content studio + QR; cash abonement issue.
- **IndexNow** crawler integration; runtime-config exposure of Tier-2 feature flags.

### Bug Fixes

- Stale calendar note after edit (missing CALENDAR_KEY invalidation); silent favorite-undo
  desync (no `.catch`); sidebar no longer scrolls inside itself.
- Analytics `staleTime` (no refetch-storm on focus); chat image-src `https?:` guard;
  `axios.isAxiosError` instead of unchecked casts on the clients export.
- Booking date+slot ts-review follow-ups; finance/inventory review fixes (CSV filter, EPSILON,
  stable keys); payroll StaffCard re-sync via key remount.

---

## [1.4.1](https://github.com/qleex-git/qleex-web/compare/v1.4.0...v1.4.1) (2026-05-05)


### Bug Fixes

* **deps:** bump axios to ^1.16.0 — 13 GHSA advisories on 1.15.0 ([1499291](https://github.com/qleex-git/qleex-web/commit/1499291d667be9d666e1d8a7ecf28ca5b6141a98))

---

## [1.4.0] - 2026-05-05

Frontend hardening + payment-leak sweep + release-please automation.

### Added

- **release-please** ([37d6c6f] / [9473a3a]) — googleapis/release-please-action@v4 на push to master, automatic version bump в `package.json` + `package-lock.json`, CHANGELOG generation, annotated git tags, GitHub Releases. Auth через "Qleex Release Bot" GitHub App (enterprise GHAS-locked GITHUB_TOKEN bypassed via App installation token).

### Changed

- **Premium master tier UI removed** ([cd924e6]) — `/master/subscription` + `/admin/analytics/subscriptions` pages, `mastersApi.getSubscription/subscribe/cancelSubscription`, `analyticsApi.subscriptions`, `useSubscriptionAnalytics`, `Subscription/SubscriptionPlan/SubscriptionStatus/SubscriptionAnalytics` types, `/subscription` routes, `paymentVisibility.subscription` + `showSubscriptionUi()`, таб «Подписки» в admin analytics.
- **Payments-leak sweep** ([8be6fb5]) — Offline Settlement Mode полностью отрепарирован:
  - `MasterSidebar` — `/payouts` + `/packages` гейтнуты `visible: showPayoutUi/showPackagesUi`
  - `routes.ts` — `/profile/devices` добавлен в `PAYMENT_ROUTES_BY_CONTEXT.client`
  - `useCards`/`useDevices` defense-in-depth — `enabled: showPaymentProcessingUi()`
  - `AdminBottomNav` — `/admin/payments`, `/admin/payouts`, `/support/payouts` гейтнуты
  - `admin/analytics/masters/[id]` — GMV `MoneyKPICard` обёрнут в `{showCommissionUi() && ...}`
- **W7 Frontend quality** ([9447ded]) — jsx-a11y warn → 0 violations ([7ce26c2]), axe-core E2E specs, keyboard depth, web-vitals, size-limit budgets, Husky/commitlint, Lighthouse on PR
- **W4 Supply chain** ([3060793]) — CodeQL + npm audit + SBOM (CycloneDX) + Trivy image + Cosign keyless verify (owner-pinned regex) + Dependabot

### Fixed

- **DaData proxy hardened** ([11f633c] + [f55e881]) — lazy `getToken()` + once-per-process WARN на missing `DADATA_TOKEN` + status-only logs (no PII leak) + null-body shape-check + 18 vitest cases
- **PhoneInput flake** ([baf6323]) — `userEvent.setup({ delay: null })` через `makeUser()` helper — убирает synthetic inter-event delays под parallel load (319 файлов)
- **postcss override** ([3baedab]) — 8.5.10 (Dependabot #50, GHSA-qx2v-qp2m-jg93)
- **uuid override** ([21164ef]) — 14.0.0 (GHSA-w5hq-g745-h8pq, Dependabot #49)

### CI

- **W5.8 Synthetic uptime** ([92a66ed]) — Playwright every 15min
- **Lighthouse on PR** ([cbe828d]) — `lighthouserc.pr.json` looser thresholds для cold runner
- **size-limit budgets** ([9f6b2da]) — 6 per-route budgets (later collapsed to global only под Turbopack — см. 1.4.1)

---

## [1.3.0] - 2026-04-29 (Offline Settlement Mode)

**Tag**: `v1.3.0` commit `047a4b0`. Re-enable: `NEXT_PUBLIC_PAYMENTS_ENABLED=true` + rebuild.
Pre-Offline recovery: `git checkout v1.2.0`.

### Changed

- **All payment-rail UI hidden by default** — 5 waves ([b5f0d5e] / [81c4c60] / [a68ff56] / [ca920bb] / [7c03406]):
  - `paymentVisibility.ts` exports `isPaymentsEnabled()` + sub-feature toggles (`showPaymentProcessingUi/showPayoutUi/showCommissionUi/showPackagesUi/showTipsUi/showPromoCodesUi/showGiftCardsUi`)
  - `PAYMENT_ROUTES_BY_CONTEXT` (client/master/admin/support) + middleware route-blocking with per-context fallback
  - `BookingFlow` skips payment step when flag OFF; deposit + cash mode is the only path
  - Earnings display **stays on** — masters see how much cash to take from clients

---

## [1.2.0] - 2026-04-21

Audit batches 6a/6c + CI/deps + OpenAPI regen.

### Added

- **Premium drift cleanup, OpenAPI int64 regen, W7.x a11y** ([a2b2a78])
- **Map view + DaData address input** ([c0c6549])

### Fixed

- **Frontend audit batches 1+3+4+6a** ([c6b403b] + [19aa448]) — sameOrigin guards, API_INTERNAL_URL, DaData auth, PII wipe, admin/support timezone, Redis rate-limit, B-FE-H1..H7 + 142 lint warnings + 16 TS errors fixed
- **CSP host-gated enforce** + new test ([6310887])
- **useToday hook** ([6310887]) — 7 SSR-hydration fixes
- **encodeURIComponent slug** — 4 places fixed
- **express-rate-limit override** — 8.2.2 (Dependabot #14, IPv4-mapped IPv6 bypass)

---

## [1.1.0] - 2026-04-14

### Added

- **PAYMENTS_ENABLED feature flag** — `NEXT_PUBLIC_PAYMENTS_ENABLED` (default: unset = off). Hides payment mode picker, saved cards, tips, payouts, promo codes in booking flow. Earnings display unaffected. ([d8618bf])
- **Batch L: Team chat page** — `/master/team-chat` with messages, quick actions (Опаздываю, Нужна помощь, Клиент пришёл), input with Enter send. Salon owners only. ([f13ac69])
- **Team chat unread badge** — MasterSidebar shows unread count on "Чат команды" link, polls only for salon owners. ([f13ac69])
- **Live flow calendar** — `CalendarBookingBlock` shows elapsed timer for CLIENT_ARRIVED bookings, pulsing status dot, red overdue ring. ([f13ac69])
- **131 new tests** — W4 (home/catalog/profile sections, 43 tests), W5 (booking detail/steps, 57 tests), W8 (calendar/chat/providers, 31 tests). ([5d985d0])

### Fixed

- **Team chat polling** — `useTeamUnreadCount` only polls for salon owners, preventing 403 spam for individual masters. ([2cdb0ec])
- **Team chat guard** — `/master/team-chat` redirects non-salon-owners to dashboard. ([2cdb0ec])
- **Reschedule timezone** — `RescheduleSheet` uses `booking.master.timezone` instead of hardcoded `"UTC"`. ([2cdb0ec])
- **Booking confirm button** — label now accounts for gift card deduction. ([2cdb0ec])
- **Status highlight leak** — `useStatusHighlight` uses `useRef` instead of module-level Map. ([2cdb0ec])
- **Test mocks** — 4 test files updated with `isPaymentsEnabled` mock for payment badge tests. ([2cdb0ec])

---

## [1.0.0] - 2026-04-13

First production-ready release. Complete frontend for the Qleex instant beauty booking platform — a single Next.js application serving 4 subdomains: client, master, admin, and support.

### Highlights

- **266 commits** since initial prototype
- **2213 unit tests** (Vitest 4 + React Testing Library + MSW), 0 failures
- **80 E2E tests** (Playwright: chromium + mobile-safari + visual regression)
- **91 pages** across 4 subdomains
- **45-device visual regression matrix** (320px to 3840px)
- **Next.js 16** with App Router, React 19, Tailwind CSS v4

### Auth & Identity

- Phone OTP auth — country picker with 200+ countries, phone masks, trunk prefix handling
- Email OTP auth — validation, format hints
- Telegram Mini App auth — auto-login via `@telegram-apps/sdk-react`, tri-state hook
- JWT storage in Zustand (persist) with Axios Bearer interceptor
- Auto-refresh on 401 — single-flight token rotation, retry queued requests
- Rate limit (429) handling with user-facing notification
- Cloudflare Turnstile CAPTCHA on auth page
- Device ID generation and binding
- Parallel accounts — `X-Registration-Context` header, host-aware auth branding
- Cross-domain auth links (client <-> master via `CrossDomainLink`)
- Account deletion — 2-phase GDPR: `DeleteAccountDialog` + `PendingDeletionBanner`

### Booking Engine

- Multi-step booking flow — service → date → slot → payment → confirmation
- `useBookingFlow` state machine — extracted, tested (30 dedicated tests)
- Booking cards with status badges, payment info, review inline
- Booking detail sheet with receipt check, reschedule, cancel actions
- Reschedule — 3-step flow with conflict recovery and blocked states
- Client reputation — trust/risk signals in master's booking view
- CLIENT_ARRIVED status with arrive action for masters
- Payment mode selector — `FULL_CARD` / `DEPOSIT_PLUS_CASH` with breakdown
- Abandoned booking recovery — intent tracking hook

### Catalog & Discovery

- Master catalog — search, sort (rating/popular/newest/distance/price), filters
- FilterBar — category, price range, rating, available today
- Geo-search — nearby toggle, distance badge, DISTANCE sort
- City picker with search, auto-timezone detection
- Master profile page — services, schedule, portfolio, reviews, trust signals
- Salon page with master list and service catalog
- Vanity URLs — `/m/[slug]` SSR with SlugEditor
- Favorites — heart toggle, smart rebook, enriched hub, retention prompts
- SSR — server-rendered master profile, salon detail, master catalog pages

### Master Cabinet

- Dashboard — KPIs (revenue, bookings, clients), charts, upcoming bookings
- Bookings — list with status filters, confirm/cancel/complete/no-show actions
- Services — CRUD with pricing, duration, categories, variants, reorder (DnD)
- Schedule — weekly editor, buffer presets (debounce autosave), exception calendar
- Schedule exceptions — tap for day off, context menu for custom hours (30-day calendar)
- Vacation mode — date range with conflict warning, "В отпуске" badge on MasterCard
- Portfolio — photo gallery with upload, delete, carousel
- Profile — bio, specialization, vanity URL, completeness score
- Subscription — plan management, Premium badge
- Salon management — team, scheduling, service catalog
- Earnings — period selector, daily chart, average check, CSV export
- Analytics — per-master revenue, clients, bookings, services dashboards
- Daily tools — time blocks UI, reschedule suggestions
- Calendar redesign — 3-day view, booking blocks, quick add, week view
- CRM — client list with notes, tags, alerts, visit photos, aftercare, CSV export
- Client reputation — trust/risk signals, `BookingClientDto` with riskLevel

### Payments

- T-Bank payment flow — redirect, return page, AUTHORIZED polling
- Two-stage holds — hold → capture, payment breakdown for all statuses
- Saved payment methods — card selector, autopay, device trust pages
- Payment mode label and breakdown (deposit + cash)
- Feature flag support (`app.payments.full-card-enabled`)
- Promo codes — `PromoCodeInput`, booking integration, promo page
- Tips — `TipSheet`, `PostVisitFlow`, anonymous notifications
- Gift cards + service packages — funding UI in booking flow

### Reviews

- Star rating component with review form
- Master reply UI, paginated reviews
- Review photos (rich content)
- Embedded reviews in booking cards and detail sheet

### Notifications & Messaging

- Notification bell badge, inbox page, date grouping, unread polling
- Deep linking — `?open={id}` booking sheet + typed targets
- Per-booking chat — `ChatSheet`, `ChatBubble`, cursor polling, optimistic send
- Smart rebooking reminders — notification item, category preferences
- Waitlist UI — `WaitlistSheet`, hooks, notification rendering
- Web Push — service worker handlers, subscription hook, preferences UI

### Admin Panel

- Dashboard — platform statistics, KPIs
- Analytics (6 pages) — overview, bookings, users, masters, services, funnel
- User management — list, search, role assignment, status changes
- Bookings — all platform bookings, filters, detail view
- Audit log — filterable, time-range queries
- Payments — transactions, refunds, admin tools
- Payouts — master payouts, status tracking, CSV export, date range
- Portfolio moderation page
- Featured master toggle
- RBAC alignment — permissions, `ReasonDialog`, 6-role support
- `QueryErrorCard` + error states for all admin pages

### Support Panel

- Scenario-first tickets, waiting states, staff tooling
- Support analytics dashboard
- Read-only bookings and users with pagination

### Responsive & Mobile

- 7 shared responsive primitives — `PageContainer`, `DataSurface`, `StickyActionBar`, `FilterDrawer`, `PageHeader`, `MobileDataCard`, `SplitViewLayout`
- 45-device visual regression matrix (phones, foldables, tablets, desktops)
- Touch targets >= 44px on all interactive elements
- PWA — installable with offline fallback, service worker, push notifications
- Safe-area insets, viewport units (svh), z-index tokens
- Mobile-specific: swipe gestures, portfolio carousel, virtualized grid
- Pull-to-refresh on all list pages
- Bottom navigation shell with host-aware routing

### Telegram Mini App

- Auto-login via initData HMAC-SHA256 verification
- Native UI — back button, main button, haptic feedback
- Theme synchronization (TMA → next-themes)
- DevChromeGate for development
- Context-aware auth (client bot vs master bot)

### Subdomain Architecture

- Host-based routing via `routes.ts` (single source of truth)
- Config-driven middleware with security headers and CSP
- Per-host PWA manifest, robots.txt, sitemap, SEO meta tags
- Cross-domain links with `CrossDomainLink` component
- Health check endpoint (`/healthz`)
- Host-aware 404, analytics host_context

### Observability

- Sentry error tracking and performance monitoring
- Analytics provider with event versioning, dedupe, PII guard
- Bundle analyzer (`npm run build:analyze`)

### Infrastructure

- Docker — multi-stage build (node:22-alpine), standalone Next.js output
- CI/CD — 3 GitHub Actions workflows (lint/test/build, E2E, deploy)
- Gitleaks secret scanning
- License compliance check (reject GPL, AGPL, SSPL)
- API sync verification (`check:api-sync`)
- API changelog enforcement (`check:api-changelog`)
- Dependabot with security alerts
- OpenAPI codegen — `openapi-typescript` from backend schema
- Nonce-based CSP in report-only mode

### Design & UX

- Dark/light theme (next-themes)
- Onboarding celebration, EmptyState primitive, checklist analytics
- Haptic feedback, shape skeletons, card animations, tab transitions
- Offline banner, skip-to-content, network error tracking
- Footer trust surface — 5 pages (about, terms, privacy, help center, support)
- Layered gradient backgrounds, decorative blobs, glass cards

---

## [0.1.0] - 2026-03-01

Initial working prototype.

### Added

- Phone/Email OTP auth with country picker
- Telegram Mini App auth (auto-login, TMA SDK)
- Master catalog: search, filters, sort (rating/popular/newest)
- Master profile page with booking flow
- Booking management (client): list, cancel
- Client profile with account deletion
- Master cabinet: dashboard, bookings, services, schedule, portfolio, profile, subscription, salon
- Admin panel: stats, users, bookings, audit, analytics (6 pages)
- Support panel: bookings, users (read-only)
- Salon page
- Reviews with star rating
- Dark/light theme (next-themes)
- Axios JWT interceptor with auto-refresh and 429 handling
- OpenAPI codegen (schema -> TypeScript types)
- Zustand stores: auth (persist), city
- Sentry error tracking
- 1010 unit tests (Vitest + RTL + MSW, 105 files)
- 80 E2E tests (Playwright: chromium + mobile-safari + visual)
- CI: GitHub Actions (lint, typecheck, unit tests, E2E)

---

[Unreleased]: https://github.com/qleex-git/qleex-web/compare/v1.4.1...HEAD
[1.4.1]: https://github.com/qleex-git/qleex-web/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/qleex-git/qleex-web/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/qleex-git/qleex-web/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/qleex-git/qleex-web/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/qleex-git/qleex-web/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/qleex-git/qleex-web/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/qleex-git/qleex-web/releases/tag/v0.1.0
