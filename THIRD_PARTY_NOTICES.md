# Third-Party Notices — Qleex Web

This document lists third-party software included in or used by this project,
along with their respective licenses. All libraries are used as unmodified
external dependencies unless noted otherwise.

---

## Permissive (MIT / Apache-2.0 / BSD / ISC)

| Library | License |
|---|---|
| Next.js | MIT |
| React / React DOM | MIT |
| TypeScript | Apache-2.0 |
| TanStack Query v5 | MIT |
| TanStack Virtual | MIT |
| Zustand | MIT |
| React Hook Form | MIT |
| Zod | MIT |
| Axios | MIT |
| Radix UI | MIT |
| lucide-react | ISC |
| embla-carousel-react | MIT |
| recharts | MIT |
| vaul | MIT |
| sonner | MIT |
| clsx / tailwind-merge / class-variance-authority | MIT / Apache-2.0 |
| tailwindcss / @tailwindcss/postcss | MIT |
| next-themes | MIT |
| libphonenumber-js | MIT |
| @telegram-apps/sdk-react | MIT |
| @marsidev/react-turnstile | MIT |
| @tanstack/react-virtual | MIT |
| @tanstack/react-query-devtools | MIT |
| @hookform/resolvers | MIT |
| @sentry/nextjs (runtime SDK) | MIT |
| Vitest / @testing-library/* / jsdom | MIT |
| MSW | MIT |
| Playwright | Apache-2.0 |
| openapi-typescript | MIT |
| shadcn/ui | MIT |
| eslint | MIT |
| tw-animate-css | MIT |
| @next/bundle-analyzer | MIT |

---

## MPL-2.0 — Review Required

MPL-2.0 requires sharing modifications to MPL-licensed files if distributed.
All packages below are used as unmodified transitive dependencies; no MPL files
have been modified.

| Library | Version | Who pulls it in | Notes |
|---|---|---|---|
| lightningcss | 1.31.1 | Tailwind CSS (build-time only) | Unmodified; build tool only, not shipped in bundle |
| axe-core | 4.11.1 | @testing-library/jest-dom | Test-only devDependency; not shipped |

**Assessment:** Acceptable. Neither library is modified. `lightningcss` is a
build-time CSS compiler; `axe-core` is a test-only accessibility engine. No
MPL copyleft obligations triggered.

---

## LGPL-3.0 — Review Required

| Library | Version | Who pulls it in | Notes |
|---|---|---|---|
| libvips (via @img/sharp) | — | Next.js (image optimization) | Transitive; unmodified native binary; not modified |

**Assessment:** Acceptable. Used as an unmodified external native library
pulled in by Next.js for server-side image optimization. LGPL permits this use.

---

## FSL-1.1-MIT — Review Required

Functional Source License 1.1 with MIT conversion (converts to MIT after 2 years).
Allows use and modification, but prohibits building a competing product.

| Library | Version | Notes |
|---|---|---|
| @sentry/cli | 2.58.5 | devDependency; build pipeline only, not shipped; Qleex is a beauty booking platform — not competing with Sentry's error monitoring business |

**Assessment:** Acceptable. `@sentry/cli` is only used in the release pipeline.
Qleex does not compete with Sentry.

---

## License Allowlist (policy)

```
Allowed:      MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, 0BSD, BlueOak-1.0.0
Review:       LGPL-2.1, LGPL-3.0, MPL-2.0, EPL-2.0, FSL-1.1-*
Banned:       GPL-2.0, GPL-3.0, AGPL-3.0, SSPL
```

Last updated: 2026-03-07
