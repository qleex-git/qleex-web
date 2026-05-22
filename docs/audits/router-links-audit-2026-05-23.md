# Routing / links / hosts audit — 13 inventories (2026-05-23)

Phase −1.2 deliverable per [routing hardening plan V4](../../../../.claude/plans/prancy-snuggling-rabin.md). Sub-agent grep + Read sweep across `qleex-web` + cross-repo `Qleex` backend.

## Summary

- **9 of 13 inventories: ✓ safe** (no fix required, status documented for future audits)
- **2 of 13 inventories: ⚠ check** (defence-in-depth follow-ups — separate ops tickets)
- **1 of 13 inventories: ✗ fix needed** (backend email URL hardcoding — separate follow-up ticket, OUT OF SCOPE for this PR)
- **1 of 13 inventories: confirms the bug we're fixing** (#11 unknown→dev fallthrough)

## 1. Host-derivation sites

- Primary: `src/middleware.ts:240` — `request.headers.get('host') || ''` (now via `getRequestHost(req)`)
- BFF: `src/lib/server/bff-security.ts:36` — `req.headers.get('host')` for API forwarding (defence-in-depth)
- RSC: `src/lib/urls.ts:194` — `headers.get('x-host-context')` (middleware-set header)
- RSC fallback: `src/lib/urls.ts:198` — `headers.get('host')` if x-host-context absent
- Client: `src/lib/urls.ts:142,159` — `window.location.host` (client-only helpers)

**Verdict ⚠**: `getHostContext` (`urls.ts:193`) reads client-supplied
`x-host-context`. **Nginx must strip inbound** `x-host-context` from public
traffic (defence-in-depth — middleware always overwrites on rewrite/next).
Separate ops ticket.

## 2. Server-side redirects

- `src/middleware.ts:226` — `NextResponse.redirect(target, decision.status)` (rule output only)
- `src/middleware.ts:249` — payment fallback redirect (same-origin)
- `src/app/m/[slug]/page.tsx:83` — `redirect(`/m/${result._redirect}`)` (relative)

No `permanentRedirect(` or `Response.redirect(`. **✓ safe.**

## 3. Client-side navigation

~70 `router.push/replace/refresh` sites — all use relative paths or template literals over IDs. 4 absolute-URL navigations:
- `src/hooks/useTips.ts:26` + `useTips/usePayment.ts:61` — vetted via `isAllowedPaymentUrl`
- `src/app/profile/cards/page.tsx:35` — `result.confirmationUrl` from API
- `src/app/bookings/payment-return/page.tsx:135` — `retryUrl!` from server
- `src/features/master-profile/MasterProfilePage.tsx:354` — read-only (share-link copy)

All `router.replace(returnTo)` in `auth/page.tsx:61,81,93,149` use already-sanitized `returnTo`.

**✓ safe.**

## 4. External `<a href>` with absolute URLs

- `dispute-procedure/page.tsx:126,139` — rospotrebnadzor.ru, rkn.gov.ru (gov regulators)
- `admin/email-campaigns/new/page.tsx:97` — github.com/qleex-git
- `HeroSection.tsx:307` + `FooterSection.tsx:105,112,118` — t.me/QleexBot, t.me/qleex_com, instagram.com
- `master/fns-partner/page.tsx:301,309,317` — lknpd.nalog.ru, apps.apple.com, play.google.com

All `rel="noreferrer"` / `target="_blank"` where appropriate. **✓ safe.**

## 5. URL builders

- `urls.ts:37-51` — `getClientOrigin / getMasterOrigin / getAdminOrigin / getSupportOrigin` (env-driven)
- `urls.ts:53` — `getOriginForContext(ctx)` (Exclude<dev|support|unknown>)
- `urls.ts:85` — `joinOrigin(origin, path)` rejects absolute (`^https?:`) + protocol-relative (`//`) + CRLF
- `urls.ts:107-119` — `toClient / toMaster / toAdmin / toSupport` use `joinOrigin`
- `urls.ts:78` — `buildLocalAuthUrl(returnTo, ctx?)` — same-origin only, encodes returnTo
- `urls.ts:221` — `getAuthUrl(ctx, returnTo)` — sanitizes via `sanitizeReturnTo` first
- `routes.ts:408-430` — `getHostOrigin(ctx, currentHostHeader?)` — uses policy `hostnames[0]` (hardcoded prod hostname); localhost-aware

**✓ safe.** All paths type-restricted via `Exclude<HostContext, 'dev' | 'support' | 'unknown'>`.

## 6. Email-template URLs (CROSS-REPO backend)

**`AppUrlProperties`** (`com.qleex.common.config.AppUrlProperties`):
- `clientBaseUrl` ← `APP_CLIENT_BASE_URL` env (default `http://localhost:3000`)
- `masterBaseUrl` ← `APP_MASTER_BASE_URL`
- `adminBaseUrl` ← `APP_ADMIN_BASE_URL`
- **No `supportBaseUrl`** — gap pending F27

`@PostConstruct validate()` enforces `https://` + no `localhost` outside `local/test/e2e` profiles.

Helpers: `clientUrl(path)` / `masterUrl(path)` / `adminUrl(path)` — `ensureLeadingSlash` concat.

### ✗ Bypasses found (NOT FIXED in this PR — separate follow-up ticket)

6 files hardcode `qleex.com` strings instead of routing through `AppUrlProperties`:
- `notifications/transport/OtpEmailService.kt:46,76,77` — `https://qleex.com/legal/...`
- `notifications/transport/LifecycleEmailService.kt:478,491,492` — `https://qleex.com/legal/...`
- `notifications/admin/EmailAdHocSendService.kt:137` — `https://qleex.com/api/v1/...`
- `notifications/handler/BookingEmailSmsNotificationHandler.kt:563` — dead-code-looking string
- `notifications/campaigns/EmailCampaignService.kt:316,378` — `https://admin.qleex.com/campaigns/{id}`
- `resources/email-src/_partials/header.mjml:9` — legacy MJML asset URL (react-email migration in progress)

Acceptable for preview / fixture / OAuth-spec callsites:
- `PostboxSimulateController.kt:223` (preview payload)
- `internal/EmailPreviewController.kt:100` (preview-only)
- `EmailPreviewFixtures.kt:46-163` (fixture stability)

**Impact**: staging emails leak prod hostnames. Doesn't block routing rollout. Separate ticket required to route through `AppUrlProperties`.

## 7. Push / Telegram URL builders

- `TelegramBotClient.kt:58` — `https://api.telegram.org/bot$botToken` (TG API, not user-facing)
- `notifications/content/DeepLinkBuilder.kt:16-125` — ALL use `urlProperties.clientUrl(...)` / `urlProperties.masterUrl(...)`
- `WebPushProperties.kt:21` — `mailto:push@qleex.com` (VAPID subject — static OK)
- `PushEndpointService.kt:27` — validates `https://` only

**✓ safe.**

## 8. OG / sitemap / robots / manifest / .well-known

- `src/app/robots.ts` — host-scoped (staging+non-client → noindex)
- `src/app/sitemap.ts` — hardcodes `https://qleex.com` (build-time)
- `src/app/m/[slug]/page.tsx` — `generateMetadata` for OG
- `public/.well-known/{mta-sts,security}.txt` — served via PASSTHROUGH_SPECIAL
- `public/manifest.{webmanifest,master.webmanifest}` — via PASSTHROUGH_PREFIXES.manifest

No `apple-app-site-association` file present (iOS Universal Links not yet wired — separate ticket if needed).

**✓ safe** for routing-rollout scope.

## 9. returnTo plumbing — **open-redirect check**

`sanitizeReturnTo` (`routes.ts:487-520`) policy:
- Strips `\n\r\t`
- Rejects `len > 256`
- Rejects `..`
- Rejects `//` (protocol-relative)
- Rejects `^(https?:|javascript:|data:)`
- Requires leading `/`
- Normalises `//` → `/`
- Per-host `RETURN_TO_POLICY.allowedPrefixes` whitelist
- Offline Settlement Mode payment-path rejection

Tests: `auth/page.test.tsx:425` (`returnTo=https://evil.com` → default), `routes.test.ts:500` (policy shape).

All readers (`auth/page.tsx:30`, `Admin/Master/SupportAuthPage.tsx`) call `sanitizeReturnTo` before use.

Writers (`buildLocalAuthUrl`, `getAuthUrl`, hooks) only encode user paths from `usePathname()`.

**✓ CONFIRMED SAFE — no open-redirect class vulnerability. No additional ticket needed.**

## 10. HostContext consumers — 18 sites

| File:line | Use | 'unknown' handling |
|---|---|---|
| `routes.ts:14` | Type def `client|master|admin|support|dev|unknown` | Source of truth |
| `routes.ts:377-381` | `getPolicy` switch — no default | `Exclude<dev|support|unknown>` at type — TS catches |
| `routes.ts:555,564` | `if (ctx === 'support')` `if (ctx === 'dev' || 'support')` | Unknown not reached (gate fires before resolveHostContext) |
| `urls.ts:54-58` | `getOriginForContext` switch — no default | `Exclude<dev|support|unknown>` at type — TS catches |
| `urls.ts:129-137` | `resolveHostContextFromEnv` returns 'dev' for unknown | Safe default |
| `urls.ts:193` | `getHostContext` VALID_CONTEXTS set | Includes all 5 but NOT 'unknown' (intentional — only middleware emits) |
| `middleware.ts:160-186` | `setSecurityHeaders` ctx switch — **added `case 'unknown'`** with strictest CSP | Fixed in this PR |
| `middleware.ts:77` | `ctx === 'client' || 'dev'` frame-ancestors | Anything else → `'none'` (safe-by-default) |
| `middleware.ts:281` | `ctx === 'client'` geo bootstrap | Skip on unknown (safe) |
| `middleware.ts:302` | `ctx === 'master' || 'admin'` noindex | reject path short-circuits before this anyway |
| `auth/page.tsx:33-99` | `getDefaultRedirect(ctx) + ctx-branch render` | Unknown not reached (middleware rejects) |
| `auth/utils.ts:28-37` | `getDefaultRedirect` switch — **added `case 'unknown': return '/'`** | Fixed in this PR |
| `not-found.tsx:14` | `ctx === 'master' || 'admin' || 'support'` | Client rendering (safe) |
| `hooks/useHostContext.ts:6,29-41` | Default 'dev' | OK |
| `hooks/useCrossDomainLink.ts:7,32-74` | NavCtx = Exclude<dev|unknown> | Fixed in this PR |
| `routes.ts:370-374` | `resolveHostContext` — narrowed to `Exclude<HostContext, 'unknown'>` | Fixed in this PR |
| `lib/analytics.ts:116` | `getCurrentHostContext()` for telemetry | Safe (client-side) |
| `components/layout/DevChromeGate.tsx:24` | `ctx === 'dev'` gate | OK |

**Verdict ✓** after this PR — 2 silent-`default` switches (`middleware.ts:160` + `auth/utils.ts:28`) fixed with explicit `case 'unknown'` arms.

## 11. Subdomain-aware routing files

- `middleware.ts` — single entry, all paths through `decide()`
- `app/admin/layout.tsx:19-20` — accessToken + `canAccessAdmin(role)` ✓
- `app/support/layout.tsx:19-20` — same with `canAccessSupport` ✓
- `app/master/layout.tsx:32-34` — role check {MASTER, ADMIN, SUPER_ADMIN} ✓
- `lib/permissions.ts:57-58` — `canAccessAdmin`/`canAccessSupport` = `isStaffRole`

**Unknown Host → 'dev' → dev-passthrough = THE BUG WE'RE FIXING.** Closed by this PR's `unknown-host` rule.

**✓ closed** by Phase 1 of this PR.

## 12. Backend CORS

- `application.yml:505` — `allowed-origins: ${CORS_ORIGINS:http://localhost:3000}` (default-local)
- `application-prod.yml:89` — S3 cors-origins includes all 4 prod hosts
- `application-staging.yml:63` — staging variants (master+admin; **missing `support.staging.qleex.com`**)
- `application-local.yml:21` — `http://localhost:3000,http://localhost:5173`

**⚠ check** — staging CORS gap. Defer until F27 DNS lands. Separate ops ticket.

Prod CORS depends on `CORS_ORIGINS` env at runtime — verify Lockbox sets it to all 4 prod hosts before stage B.

## 13. CSP `connect-src` / `frame-src`

`middleware.ts:120` connect-src:
```
'self' {apiOrigin} https://qleex.com https://master.qleex.com
https://admin.qleex.com https://support.qleex.com https://api.qleex.com
https://*.sentry.io https://www.google-analytics.com
https://analytics.google.com https://region1.google-analytics.com
https://tiles.openfreemap.org
```

`frame-src 'none'` (line 122).
`frame-ancestors` (line 77): client/dev → `'self' web.telegram.org *.telegram.org`; else `'none'`.

CSP `connect-src` includes `support.qleex.com` even though F27 DNS isn't provisioned yet — DNS-future-proof, no harm.

CSP cross-check with email-template hosts: emails link to `qleex.com/legal/*`, `admin.qleex.com/campaigns/*`, `cdn.qleex.com` (img-src only).

**✓ safe.**

## Carried-over follow-up tickets

1. **Backend email URL hardcoding** (Inventory 6) — 6 files use `qleex.com` strings instead of `AppUrlProperties.{client,admin}Url()`. Staging emails leak prod hostnames.
2. **Nginx strip inbound `x-host-context`** (Inventory 1) — defence-in-depth on the BFF/RSC fallback path.
3. **Backend staging CORS missing `support.staging.qleex.com`** (Inventory 12) — defer until F27.
4. **AppUrlProperties needs `supportBaseUrl`** (Inventory 6) — add when F27 DNS unblocks.
5. **iOS Universal Links** (Inventory 8) — no `apple-app-site-association` file — add if/when iOS app ships.

All deferred — out of scope for the routing rollout PR.
