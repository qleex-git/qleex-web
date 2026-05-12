# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
npm run dev                    # Start Next.js dev server (port 3000)
npm run build                  # Production build
npm run build:analyze          # Build with bundle analyzer (ANALYZE=true)

# Linting & type-checking
npm run lint                   # ESLint
npx tsc --noEmit               # TypeScript type-check

# Unit tests (Vitest)
npm test                       # Watch mode
npx vitest run                 # Single run, all tests
npx vitest run src/path/to/file.test.tsx  # Single file

# E2E tests (Playwright)
npm run test:e2e               # Functional E2E (chromium + mobile safari)
npm run test:e2e:visual        # Visual regression (45-device matrix)
npm run test:e2e:update-snapshots  # Update visual baselines
npx playwright test e2e/specific.spec.ts  # Single spec

# API type generation
npm run gen:schema             # Fetch latest OpenAPI spec from backend
npm run gen:api                # Generate TS types from openapi.yaml
npm run check:api-sync         # Verify generated types match schema
npm run check:api-changelog    # Detect undocumented breaking changes
```

## Architecture

**Next.js 16 App Router** with multi-subdomain routing, React 19 Server Components, and Telegram Mini App support.

### Subdomain split

All subdomains are served from one Next.js instance. Routing is controlled by host header detection in middleware:

| Host | Routes | Purpose |
|------|--------|---------|
| `qleex.com` (client) | `/`, `/auth`, `/masters`, `/bookings`, `/profile`, `/salons`, `/m/[slug]` | Client-facing booking platform |
| `master.qleex.com` | `/master/*` | Master dashboard (services, schedule, bookings, analytics) |
| `admin.qleex.com` | `/admin/*` | Admin panel (analytics, users, audit, payouts) |
| `support.qleex.com` | `/support/*` | Support panel (read-only, future) |

**Key routing files:**
- `src/middleware.ts` — Host routing, security headers (CSP with nonces), HSTS, robot tags
- `src/lib/routes.ts` — Single source of truth for route policies (SD-0, ~1400 lines)
- `src/lib/urls.ts` — URL builders, cross-domain links, return-to policy (SD-5)

In local dev, all subdomains default to localhost — no host config needed.

### Data flow

- **Server-side:** `src/lib/server/public-api.ts` — fetch with revalidation for SSR pages (`/masters`, `/masters/[id]`, `/salons/[id]`)
- **Client-side:** TanStack Query v5 hooks (`useBookings`, `useMasters`, `useChat`, etc.) calling `src/lib/api.ts` via Axios
- **Auth:** Zustand store (`src/stores/auth.ts`) with JWT tokens in localStorage. Axios interceptor (`src/lib/axios.ts`) handles Bearer auth + single-flight token refresh on 401

### API layer

- `src/lib/api.ts` — 100+ client/master API methods
- `src/lib/admin-api.ts` — Admin/support API methods
- `src/openapi.yaml` — OpenAPI 3.1 schema (source of truth)
- `src/types/api-generated.ts` — Auto-generated types via `openapi-typescript`

Always run `npm run gen:api` after modifying `openapi.yaml`.

### State management

- **Zustand** (with localStorage persist): auth, city selection, consent preferences
- **TanStack Query**: all server state (bookings, masters, analytics, chat)
- **React Hook Form + Zod v4**: form state and validation

### Telegram Mini App

The app doubles as a Telegram Mini App via `@telegram-apps/sdk-react`. TMA auto-login uses `initData` to skip phone OTP. The `useTelegramApp` hook provides TMA context; outside Telegram it returns `{ isTMA: false }`.

## Responsive design rules

All new pages MUST use `PageContainer`. See `CONTRIBUTING.md` for the full primitive table:
- `PageContainer` — required for all pages
- `PageHeader` — standard page shells (exemptions: auth flows, dashboards, calendar layouts)
- `StickyActionBar` — mobile form submissions
- `DataSurface` — tables with >3 columns
- `FilterDrawer` — admin/support filters

Status/role rendering MUST use meta registries (`getBookingStatusMeta`, `getRoleMeta`, `getUserStatusMeta`) — never inline status label constants.

Interactive controls must be >= 44px on mobile.

## Visual regression

45-device matrix from 320px to 3840px. Baselines are deterministic:
- Time frozen to `2026-01-15T12:00:00Z`
- Animations disabled via `prepareForScreenshot()`
- Viewport definitions in `e2e/fixtures/responsive.ts`
- Snapshot updates go in **separate commits** with human review

## Testing setup

- **Unit:** Vitest + React Testing Library + MSW v2 for API mocking. Setup in `src/test/setup.tsx`
- **E2E:** Playwright with projects: chromium, mobile-safari, visual
- 80%+ coverage target

## Environment

Only `NEXT_PUBLIC_API_URL=http://localhost:8080` is required for local dev. Subdomain host vars default to localhost. See `.env.example` for all options.

The backend must be running on port 8080; Next.js proxies `/api/*` requests to it via rewrites in `next.config.ts`.

## Backend (sibling repo `../qleex`)

Kotlin + Spring Boot 4 backend. To run locally:

```bash
cd ../qleex
docker-compose up -d                                        # PostgreSQL 18 on port 5433
./gradlew bootRun --args='--spring.profiles.active=local'   # Backend on port 8080
```

### API zones (RBAC)

| Prefix | Access |
|--------|--------|
| `/api/v1/auth/**` | Public (no token) |
| `/api/v1/public/**` | Public (master profiles, slots) |
| `/api/v1/app/**` | Any authenticated (CLIENT, MASTER) |
| `/api/v1/support/**` | SUPPORT, ADMIN |
| `/api/v1/admin/**` | ADMIN only |

Roles: `CLIENT`, `MASTER`, `ADMIN`, `SUPPORT`. Auth providers: `PHONE`, `EMAIL`, `TELEGRAM`, `GOOGLE`, `APPLE`.

### Auth flows

- **Phone/Email OTP:** `POST /auth/phone/request` → `POST /auth/phone/verify` → JWT tokens (access 15min + refresh 30d)
- **Telegram Mini App:** `POST /auth/telegram` with `initData` (HMAC-SHA256 verified) → tokens
- **Telegram Deep-Link:** `POST /auth/telegram/intent` → bot sends OTP in chat → `POST /auth/telegram/verify`
- **Token refresh:** `POST /auth/refresh` (single-flight rotation)

### DTO conventions (frontend must match)

- **Prices:** DB stores kopecks (`price_kopecks INT`), API returns rubles (`price: Int`). Frontend works with rubles.
- **Services:** Entity field `name`, DTO field `title`. Frontend uses `title`.
- **Schedule:** `schedule: List<MasterScheduleDto>` (not `schedules`).
- **Boolean fields:** `isActive` serializes as `active` (Jackson getter convention).

### Booking statuses

`PENDING → CONFIRMED → COMPLETED / NO_SHOW`, `PENDING/CONFIRMED → CANCELLED`.

### Swagger

Backend Swagger UI: `http://localhost:8080/swagger-ui.html`

### Environment flags

- **`NEXT_PUBLIC_PAYMENTS_ENABLED`** — master toggle for payment-processing UI.
  Unset or anything other than exactly `"true"` activates **Offline Settlement
  Mode**: booking still works, service prices and master earnings remain
  visible, but commission, payouts, packages, cards, promo codes, gift cards,
  tips, receipts, payment-status, and the "Оплатить" buttons are hidden;
  direct payment URLs 302 to the per-host fallback. The granular policy lives
  in `src/lib/payment-visibility.ts`; host-aware route gating in
  `src/lib/routes.ts` (`PAYMENT_ROUTES_BY_CONTEXT`). Premium master subscription
  tier was fully removed 2026-04-27 — `Subscription*` types/routes/api/UI all
  deleted, no `showSubscriptionUi()` helper anymore.
- **`NEXT_PUBLIC_FULL_CARD_ENABLED`** — opts the booking flow into the full-card
  payment mode when payments are enabled. Honors `NEXT_PUBLIC_PAYMENTS_ENABLED`
  in Offline Mode (forced to `DEPOSIT_PLUS_CASH`).
- **`NEXT_PUBLIC_PHONE_AUTH_ENABLED`** — master toggle for the phone-OTP auth
  surface. Unset or anything other than exactly `"true"` hides the phone tab
  from all four auth flows (client, master, admin, support); email becomes the
  default and only OTP method visible. `PhoneInput` is dynamic-imported behind
  the flag so the country-picker payload does not ship in the /auth bundle.
  Build-time only — verify the deployed value via `GET /api/runtime-config`;
  must agree with backend `/actuator/info.app.phoneAuthEnabled` (drift means a
  flag-on FE is hitting a flag-off BE or vice versa). Default OFF until ИП
  registration completes and the SMSC.ru contract is in place. Enable
  procedure: `docs/runbooks/phone-auth-toggle.md` in the Qleex backend repo.
