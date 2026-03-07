# Changelog

All notable changes to the Qleex frontend are documented in this file.

Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Cloudflare Turnstile CAPTCHA on auth page
- E2E workflow: skip for Dependabot PRs, cancel-in-progress on pushes

## [0.1.0] - 2026-03-01

### Added
- Phone/Email OTP auth with country picker
- Telegram Mini App auth (auto-login, TMA SDK)
- Subdomain split: `qleex.com` (client), `master.qleex.com` (master), `admin.qleex.com` (admin)
- Master catalog: search, filters, sort (rating/popular/newest)
- Master profile page with booking flow
- Booking management (client): list, cancel
- Client profile with account deletion (GDPR, 2-phase)
- Master cabinet: dashboard, bookings, services, schedule, portfolio, profile, subscription, salon
- Admin panel: stats, users, bookings, audit, analytics (overview, bookings, users, masters, services, funnel)
- Support panel: bookings, users (read-only)
- Salon page
- Reviews with star rating
- Dark/light theme (next-themes)
- PWA manifest per subdomain
- Robots.txt + sitemap per subdomain
- SEO meta tags
- Haptics (TMA API + vibrate fallback)
- TMA back/main buttons
- Cross-domain auth links (client <-> master)
- Axios JWT interceptor with auto-refresh and 429 handling
- OpenAPI codegen (schema -> TypeScript types)
- Zustand stores: auth (persist), city
- Virtual scrolling (@tanstack/react-virtual)
- Sentry error tracking
- 1010 unit tests (Vitest + RTL + MSW, 105 files)
- 80 E2E tests (Playwright: chromium + mobile-safari + visual)
- CI: GitHub Actions (lint, typecheck, unit tests, E2E)
