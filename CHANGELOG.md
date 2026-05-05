# Changelog

All notable changes to the Qleex frontend are documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.4.1](https://github.com/qleex-git/qleex-web/compare/v1.4.0...v1.4.1) (2026-05-05)


### Bug Fixes

* **deps:** bump axios to ^1.16.0 — 13 GHSA advisories on 1.15.0 ([1499291](https://github.com/qleex-git/qleex-web/commit/1499291d667be9d666e1d8a7ecf28ca5b6141a98))

## [Unreleased]

_No unreleased changes._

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

[Unreleased]: https://github.com/qleex-git/qleex-web/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/qleex-git/qleex-web/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/qleex-git/qleex-web/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/qleex-git/qleex-web/releases/tag/v0.1.0
