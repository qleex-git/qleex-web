/**
 * SD-0: routes.ts — Single source of truth for subdomain routing.
 *
 * Subdomains: qleex.com (client), master.qleex.com (master), admin.qleex.com (admin).
 *
 * NOTE: support is a separate product/domain (support.qleex.com),
 * NOT a subset of admin.qleex.com. SUPPORT_POLICY routes /support/* and is
 * active in prod since 2026-06-08 (F27 DNS + TLS landed — support.qleex.com
 * added to SUPPORT_POLICY.hostnames).
 */

// Owner: routing — see CODEOWNERS for src/lib/routes.ts + src/middleware.ts.

// ─── Types ───────────────────────────────────────────────────────────

export type HostContext = 'client' | 'master' | 'admin' | 'support' | 'dev' | 'unknown'

export const FUTURE_HOSTS = {
  support: { hostname: 'support.qleex.com' },
} as const

export type MatchType = 'prefix' | 'exact'

export type Decision =
  | { kind: 'next'; headers?: Record<string, string> }
  | { kind: 'redirect'; status: 301 | 302 | 307 | 308; location: string }
  | { kind: 'rewrite'; destination: string; headers?: Record<string, string> }
  | { kind: 'reject'; status: 404; reason: string }

/**
 * Rule IDs emitted by decideDebug. Exported for test coverage: any new rule
 * MUST be added here AND have a matching ROUTE_MATRIX case (assertion in
 * routes.test.ts re-derives the tested set from this list).
 */
export const RULE_IDS = [
  'passthrough-path',
  'www-redirect',
  'unknown-host',
  'unknown-host-observed',
  'client-auth-removed',
  'dev-passthrough',
  'trailing-slash',
  'root-redirect',
  'rewrite',
  'canonical',
  'deny',
  'deny-reject',
  'allow',
  'fallback',
] as const

export interface DecisionDebug {
  decision: Decision
  ruleId: string
  ctx: HostContext
}

/**
 * A path that belongs to a different host context.
 *
 * - `redirect` (default) — bounce the user to the owning host (302). Use ONLY
 *   for canonical-namespace conveniences we deliberately keep.
 * - `reject` — return a branded 404. Cross-context paths that the current host
 *   does NOT own must reject, never silently dump the user onto another
 *   subdomain (a privileged admin must never land on the client app).
 */
export type DenyRedirectRule = {
  match: { type: MatchType; value: string }
  action?: 'redirect'
  target: Exclude<HostContext, 'dev' | 'support' | 'unknown'>
  stripPrefix?: string
}
export type DenyRejectRule = {
  match: { type: MatchType; value: string }
  action: 'reject'
}
export type DenyRule = DenyRedirectRule | DenyRejectRule

export interface AllowRule {
  type: 'exact' | 'prefix'
  value: string
}

export interface CanonicalRule {
  internalPrefix: string
  status: 301
}

export type RewriteMap = Record<string, string>

export type FallbackAction =
  | { type: 'allow' }
  | { type: 'redirect'; path: string }

export interface HostPolicy {
  hostnames: string[]
  context: Exclude<HostContext, 'dev' | 'unknown'>
  allow: AllowRule[]
  rewrites: RewriteMap
  denyRules: DenyRule[]
  rootRedirect: string | null
  canonical: CanonicalRule | null
  fallback: FallbackAction
}

// ─── Client bottom-nav model (Stream C — Phase-1 audit #3) ───────────
//
// Single source of truth for the CLIENT tab bar. Split by auth state so an
// anonymous visitor's primary row is browse-first and never a login wall:
// every ANON tab is a public destination. The login-gated surfaces live in the
// authenticated model (and, for anon, are reachable via the «Войти» CTA the
// component renders). Icons are intentionally NOT here — routes.ts is imported
// by the edge middleware and must stay React-free; BottomNav.tsx maps
// href → lucide icon.

export interface ClientNavTab {
  href: string
  label: string
  /** True when the destination needs a session. Anonymous taps on such a tab
   *  are intercepted into the auth sheet rather than navigating to a wall. */
  requiresAuth: boolean
}

export interface ClientNavModel {
  /** The 4 primary tabs shown in the bar; the shell appends the «Ещё» button. */
  primary: ClientNavTab[]
  /** Overflow destinations surfaced inside the «Ещё» sheet. */
  more: ClientNavTab[]
}

// Anonymous: browse-first. All four primary tabs are public catalog/search
// surfaces — tapping any of them navigates, never a login wall.
const CLIENT_NAV_ANON: ClientNavModel = {
  primary: [
    { href: '/masters', label: 'Мастера', requiresAuth: false },
    { href: '/salons', label: 'Салоны', requiresAuth: false },
    { href: '/categories', label: 'Категории', requiresAuth: false },
    { href: '/help-center', label: 'Помощь', requiresAuth: false },
  ],
  // «Ещё»-sheet items navigate directly (the shell does not intercept them),
  // so anon overflow lists public pages only; the auth entry point is the
  // «Войти» CTA the component renders via `moreExtra`.
  more: [
    { href: '/about', label: 'О сервисе', requiresAuth: false },
    // /reviews is DELIBERATELY NOT LINKED here (product decision 2026-07-21). The public
    // social-proof wall is built, tested and still routable (see CLIENT short-path handling
    // and the master-host /reviews → /master/reviews rewrite, both unchanged) — it is simply
    // not promoted until review volume is sufficient to make the wall convincing.
    // Do NOT "fix" this by re-adding a nav entry; flip NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED
    // and re-link here + in the client footer together when the volume is there.
  ],
}

// Authenticated: the full set, with notifications + profile folded into «Ещё».
const CLIENT_NAV_AUTH: ClientNavModel = {
  primary: [
    { href: '/masters', label: 'Мастера', requiresAuth: false },
    { href: '/bookings', label: 'Записи', requiresAuth: true },
    { href: '/chats', label: 'Чаты', requiresAuth: true },
    { href: '/favorites', label: 'Избранное', requiresAuth: true },
  ],
  more: [
    { href: '/notifications', label: 'Уведомления', requiresAuth: true },
    { href: '/profile', label: 'Профиль', requiresAuth: true },
  ],
}

/**
 * Pick the client bottom-nav model for the current auth state (audit #3).
 * Anonymous → browse-first public tabs; authenticated → the full set.
 */
export function getClientNavModel(isAuthenticated: boolean): ClientNavModel {
  return isAuthenticated ? CLIENT_NAV_AUTH : CLIENT_NAV_ANON
}

/**
 * Every client bottom-nav destination — both the anon and authed models, primary + «Ещё».
 * These are the top-level tabs: the contextual mobile header shows the logo (no back arrow)
 * on them, since there is nowhere "up" to go. Derived from the nav model so the header's root
 * set can NEVER drift from the bar — the header previously hard-coded only the AUTHED tabs, so
 * anon primaries (/salons, /categories, /help-center) rendered a stray back button and /salons
 * showed a blank centre for logged-out visitors (audit #3, the bulk of first-touch traffic).
 */
export function getClientRootPaths(): Set<string> {
  const paths = new Set<string>()
  for (const authed of [false, true]) {
    const model = getClientNavModel(authed)
    for (const tab of [...model.primary, ...model.more]) paths.add(tab.href)
  }
  return paths
}

export interface DecideInput {
  hostHeader: string
  pathname: string
  search: string
}

export interface ReturnToPolicy {
  paramName: string
  maxLength: number
  allowedPrefixes: Record<Exclude<HostContext, 'dev' | 'unknown'>, string[]>
}

// ─── Helpers ─────────────────────────────────────────────────────────

/** Strip port from host header: 'master.qleex.com:443' → 'master.qleex.com'.
 *
 * Hardened 2026-05-22 after routing-security audit:
 *   - Lowercase (case-insensitive policy lookup)
 *   - Strip trailing FQDN dot (`support.localhost.` → `support.localhost`)
 *   - Robust port-strip via URL parser (IPv6 `[::1]:3000` safe)
 *   - Punycode is intentionally NOT decoded — policy whitelist is exact
 *     ASCII matches, so `xn--*.localhost` won't match `support.localhost`
 *     and falls to the `isKnownHost` deny-list below.
 */
export function stripPort(host: string): string {
  if (!host) return ''
  let h: string
  try {
    h = new URL(`http://${host}`).hostname.toLowerCase()
  } catch {
    // Malformed header — fall back to original behaviour, defensive only.
    h = (host.split(':')[0] || '').toLowerCase()
  }
  // Trailing FQDN dot (`support.localhost.` is valid but rarely seen).
  if (h.endsWith('.')) h = h.slice(0, -1)
  if (!h) return ''
  // IDN policy: A-label (punycode `xn--*`) only. Non-ASCII rejected
  // to close the IDN-bypass attack (e.g. `кьюлиикс.рф` arriving as
  // raw unicode). Future Cyrillic IDN ships → add explicit punycode
  // entries to HOST_POLICIES directly, no decoding needed here.
  if (/[^\x00-\x7f]/.test(h)) return ''
  return h
}

/** Whitelist of hosts the router accepts. Anything else → 404 to prevent
 * unknown subdomains (e.g. `sdf.localhost`, `xn--ttt.localhost`) from
 * silently serving the client app. Auto-built from HOST_POLICIES so it
 * stays in sync. `localhost` bare is added explicitly for dev. */
let _KNOWN_HOSTS_CACHE: Set<string> | null = null
function knownHosts(): Set<string> {
  if (_KNOWN_HOSTS_CACHE) return _KNOWN_HOSTS_CACHE
  const set = new Set<string>()
  for (const policy of HOST_POLICIES) {
    for (const h of policy.hostnames) set.add(h.toLowerCase())
  }
  // Bare `localhost` = client dev convenience (without any subdomain).
  set.add('localhost')
  // Loopback IP — same convenience as bare localhost.
  set.add('127.0.0.1')
  _KNOWN_HOSTS_CACHE = set
  return set
}
export function isKnownHost(stripped: string): boolean {
  return knownHosts().has(stripped)
}

// ─── Unknown-host mode flag + extra-allowlist env vars ────────────────
//
// Server-only env-vars (NO NEXT_PUBLIC_ prefix) — these gate routing
// security and must NOT ship in the public client bundle, otherwise an
// attacker reading the bundle learns the prod allowlist + flag state.
// Middleware runs at the edge runtime which has access to server env.

type UnknownHostMode = 'off' | 'log-only' | 'enforce'

function readMode(): UnknownHostMode {
  const v = process.env.UNKNOWN_HOST_MODE
  if (v === 'log-only' || v === 'off') return v
  // Default = enforce. Per-deploy ops can flip to log-only via env-flip to
  // capture a baseline week before locking down. Users explicitly want the
  // unknown-host leak (e.g. typos like `masters.localhost` plural, or random
  // subdomain probes) to NEVER serve the client app — even in dev. Custom
  // dev hostnames (ngrok, codespaces, qleex.test) go through DEV_HOST_ALLOWLIST.
  return 'enforce'
}

/**
 * Exact-match staging hosts. NOT a regex tail — `evil.staging.qleex.com`
 * would otherwise pass if attacker controls a subtree.
 *
 * NOTE: support-staging.qleex.com intentionally absent until F27 prod
 * DNS for support lands (per audit-2026-05-21 deferred memory).
 */
const STAGING_HOSTS: ReadonlySet<string> = new Set([
  'staging.qleex.com',
  'client-staging.qleex.com',
  'master-staging.qleex.com',
  'admin-staging.qleex.com',
])

function readHostSet(envVar: string | undefined): ReadonlySet<string> {
  if (!envVar) return new Set()
  return new Set(
    envVar.split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
  )
}

const DEV_HOST_EXTRAS: ReadonlySet<string> = readHostSet(process.env.DEV_HOST_ALLOWLIST)
const PROD_HOST_EXTRAS: ReadonlySet<string> = readHostSet(process.env.PROD_HOST_ALLOWLIST)

/**
 * Host-allowlist check used by the unknown-host gate. Combines:
 *   - HOST_POLICIES.hostnames + bare localhost / 127.0.0.1 (`knownHosts()`)
 *   - STAGING_HOSTS exact-match list
 *   - DEV_HOST_ALLOWLIST extras (ngrok, codespaces, qleex.test, …)
 *   - PROD_HOST_ALLOWLIST extras (preview deployments, monitoring hosts)
 *
 * Returns false for empty host, non-ASCII (stripped to '' by stripPort),
 * or anything else not whitelisted.
 */
export function isKnownHostV2(stripped: string): boolean {
  if (!stripped) return false
  if (knownHosts().has(stripped)) return true
  if (STAGING_HOSTS.has(stripped)) return true
  if (DEV_HOST_EXTRAS.has(stripped)) return true
  if (PROD_HOST_EXTRAS.has(stripped)) return true
  return false
}

/**
 * Read UNKNOWN_HOST_MODE per call (not cached at module load) so tests can
 * stub the env per-test via `vi.stubEnv`. Runtime cost is one env-var read
 * per request — microseconds, negligible vs network latency.
 */
export function getUnknownHostMode(): UnknownHostMode {
  return readMode()
}

// Boot log — emitted once, lazily on first request (cannot run at module
// load because HOST_POLICIES is declared further down + this module is
// imported by the edge runtime before all declarations are initialised).
// Skipped under vitest (process.env.VITEST set) — tests stub envs per-test
// and a module-load side effect would break the test runner.
let _BOOT_LOG_EMITTED = false
function emitBootLogOnce(): void {
  if (_BOOT_LOG_EMITTED) return
  _BOOT_LOG_EMITTED = true
  if (typeof console === 'undefined' || process.env.VITEST) return
  const bootMode = readMode()
  // Defensive sanity check — refuses to honour `enforce` if HOST_POLICIES
  // was somehow shipped empty (would 404 everything). knownHosts() is safe
  // at this point: we're inside a request handler, all module-level
  // declarations have completed.
  if (bootMode === 'enforce' && knownHosts().size === 0) {
    console.error(JSON.stringify({
      event: 'router.boot_error',
      reason: 'enforce_with_empty_allowlist',
    }))
    return
  }
  console.info(JSON.stringify({
    event: 'router.boot',
    mode: bootMode,
    devExtras: DEV_HOST_EXTRAS.size,
    prodExtras: PROD_HOST_EXTRAS.size,
    stagingHosts: STAGING_HOSTS.size,
    trustForwardedHost: process.env.TRUST_FORWARDED_HOST === 'true',
  }))
}

/** Prefix-safe match: '/master' matches '/master' and '/master/x', but NOT '/masters' */
export function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(prefix + '/')
}

// ─── Passthrough ─────────────────────────────────────────────────────

export const PASSTHROUGH_PREFIXES = [
  '/_next/',
  '/api/',
  '/icons/',
  '/manifest',
  '/sitemap',
  '/monitoring',
  '/assets/',
  '/fonts/',
] as const

export const PASSTHROUGH_EXACT = [
  '/sw.js',
  '/favicon.ico',
  '/robots.txt',
  '/healthz',
  '/~offline',
  '/apple-app-site-association',
] as const

export const PASSTHROUGH_SPECIAL = [
  '/__nextjs',
  '/.well-known/',
  '/opengraph-image',
  '/twitter-image',
  '/icon',
  '/apple-icon',
] as const

export function isPassthroughPath(pathname: string): boolean {
  for (const prefix of PASSTHROUGH_PREFIXES) {
    if (pathname.startsWith(prefix)) return true
  }
  for (const exact of PASSTHROUGH_EXACT) {
    if (pathname === exact) return true
  }
  for (const special of PASSTHROUGH_SPECIAL) {
    if (pathname.startsWith(special)) return true
  }
  return false
}

// ─── Host Policies ───────────────────────────────────────────────────

const CLIENT_POLICY: HostPolicy = {
  hostnames: ['qleex.com'],
  context: 'client',
  allow: [
    { type: 'exact', value: '/' },
    // 2026-05-23: `/auth` REMOVED from client allow — the dedicated client
    // auth page (`qleex-id` flow) is obsolete. Clients now log in via inline
    // modals from any page (booking flow, profile, etc.) via the shared
    // useAuthFlow hook. Visits to qleex.com/auth are redirected to `/` via
    // the dedicated `client-auth-removed` rule in decideDebug.
    { type: 'prefix', value: '/masters' },
    { type: 'prefix', value: '/m' },
    { type: 'exact', value: '/bookings' },
    { type: 'exact', value: '/chats' },
    { type: 'exact', value: '/profile' },
    { type: 'exact', value: '/settings/privacy' },
    { type: 'prefix', value: '/salons' },
    // Magic-link landing — a dedicated /auth/* path (the bare /auth redirect to
    // `/` is exact-match only, so this is reachable). CLIENT/MASTER only.
    { type: 'exact', value: '/auth/magic' },
  ],
  rewrites: {},
  // Strict cross-context isolation: paths that belong to master/admin are NOT
  // bounced to those hosts — they 404 on qleex.com. Client owns only its own
  // surface; staff/master URLs typed on the client host are a mistake, not a
  // redirect target.
  denyRules: [
    { match: { type: 'prefix', value: '/admin' }, action: 'reject' },
    { match: { type: 'prefix', value: '/master' }, action: 'reject' },
    { match: { type: 'exact', value: '/dashboard' }, action: 'reject' },
    { match: { type: 'exact', value: '/services' }, action: 'reject' },
    { match: { type: 'exact', value: '/schedule' }, action: 'reject' },
    { match: { type: 'exact', value: '/portfolio' }, action: 'reject' },
    { match: { type: 'exact', value: '/salon' }, action: 'reject' },
    // prefix (not exact) so the master-owned /clients SUBTREE — e.g. /clients/import (T1.2) — 404s
    // on the client host too, not just the bare /clients.
    { match: { type: 'prefix', value: '/clients' }, action: 'reject' },
    // Explicit denylist of the remaining master/admin/support-owned short-paths
    // that have NO client route, so they 404 instead of falling through to the
    // `allow` fallback (defence against denylist drift vs the staff rewrites).
    // NOTE: deliberately EXCLUDES paths that ARE real client routes —
    // /about /bookings /profile /reviews /notifications /tickets /help — which
    // must keep rendering on qleex.com.
    { match: { type: 'exact', value: '/analytics' }, action: 'reject' },
    { match: { type: 'exact', value: '/audit' }, action: 'reject' },
    { match: { type: 'exact', value: '/calendar' }, action: 'reject' },
    { match: { type: 'exact', value: '/email-campaigns' }, action: 'reject' },
    { match: { type: 'exact', value: '/finance' }, action: 'reject' },
    { match: { type: 'exact', value: '/fns-partner' }, action: 'reject' },
    { match: { type: 'exact', value: '/inventory' }, action: 'reject' },
    { match: { type: 'exact', value: '/calendar-sync' }, action: 'reject' },
    { match: { type: 'exact', value: '/tax' }, action: 'reject' },
    { match: { type: 'exact', value: '/content' }, action: 'reject' },
    { match: { type: 'exact', value: '/demand' }, action: 'reject' },
    { match: { type: 'exact', value: '/location-quality' }, action: 'reject' },
    { match: { type: 'exact', value: '/onboarding' }, action: 'reject' },
    { match: { type: 'exact', value: '/packages' }, action: 'reject' },
    { match: { type: 'exact', value: '/payments' }, action: 'reject' },
    { match: { type: 'exact', value: '/payouts' }, action: 'reject' },
    { match: { type: 'exact', value: '/payroll' }, action: 'reject' },
    { match: { type: 'exact', value: '/promote' }, action: 'reject' },
    { match: { type: 'exact', value: '/win-back' }, action: 'reject' },
    { match: { type: 'exact', value: '/staff' }, action: 'reject' },
    { match: { type: 'exact', value: '/access-review' }, action: 'reject' },
    { match: { type: 'exact', value: '/master-addresses' }, action: 'reject' },
    { match: { type: 'exact', value: '/team-chat' }, action: 'reject' },
    { match: { type: 'exact', value: '/users' }, action: 'reject' },
    // Admin-only (mirrors /users, /audit, /staff). /tickets is intentionally NOT
    // here — it's a shared path (client/master/support all own a tickets surface).
    { match: { type: 'exact', value: '/abuse-reports' }, action: 'reject' },
    { match: { type: 'prefix', value: '/moderation' }, action: 'reject' },
  ],
  rootRedirect: null,
  canonical: null,
  fallback: { type: 'allow' },
}

const MASTER_POLICY: HostPolicy = {
  hostnames: ['master.qleex.com', 'master.localhost'],
  context: 'master',
  allow: [
    { type: 'exact', value: '/auth' },
    { type: 'exact', value: '/auth/magic' },
    { type: 'exact', value: '/settings/privacy' },
    // Shared help-center (articles "для клиентов и мастеров") — the master help
    // page + its topic cards link here, so it must resolve on master.qleex.com,
    // not 404. Same page as qleex.com/help-center.
    { type: 'prefix', value: '/help-center' },
  ],
  rewrites: {
    '/dashboard': '/master/dashboard',
    '/services': '/master/services',
    '/inventory': '/master/inventory',
    '/calendar-sync': '/master/calendar-sync',
    '/tax': '/master/tax',
    '/content': '/master/content',
    '/demand': '/master/demand',
    '/schedule': '/master/schedule',
    '/bookings': '/master/bookings',
    '/calendar': '/master/calendar',
    '/clients': '/master/clients',
    '/portfolio': '/master/portfolio',
    '/credentials': '/master/credentials',
    '/profile': '/master/profile',
    '/onboarding': '/master/onboarding',
    // No /master/settings/privacy file — page identical для master+client (auth-state based).
    // Master subdomain serves shared /settings/privacy via MASTER_POLICY.allow.
    '/salon': '/master/salon',
    '/payouts': '/master/payouts',
    '/packages': '/master/packages',
    '/analytics': '/master/analytics',
    '/finance': '/master/finance',
    '/payroll': '/master/payroll',
    '/reviews': '/master/reviews',
    '/notifications': '/master/notifications',
    '/tickets': '/master/tickets',
    '/help': '/master/help',
    // Master LK pages that the sidebar links to. Without these short→/master/*
    // rewrites the nav entry fell through to the /dashboard fallback:
    //   - /team-chat  (SALON_NAV, always visible) → was a hard broken-nav bug
    //   - /fns-partner ("Мой налог", gated by showPayoutUi) → broke when the
    //     payouts flag is on. Visibility flags gate the chrome, not routability.
    '/team-chat': '/master/team-chat',
    '/chats': '/master/chats',
    '/fns-partner': '/master/fns-partner',
    '/promote': '/master/promote',
    '/win-back': '/master/win-back',
    // The prospective-master landing moved to the public client host
    // (qleex.com/business). master.qleex.com/about is retired → no rewrite,
    // so it 404s via strict isolation.
  },
  // Strict cross-context isolation: client/admin paths typed on master.qleex.com
  // 404 rather than redirect. Internal cross-links that legitimately point at
  // the client app use absolute https://qleex.com/... URLs instead of relying
  // on a deny redirect.
  denyRules: [
    { match: { type: 'prefix', value: '/masters' }, action: 'reject' },
    { match: { type: 'prefix', value: '/salons' }, action: 'reject' },
    { match: { type: 'prefix', value: '/admin' }, action: 'reject' },
    // /about retired — the prospective-master landing moved to the public
    // qleex.com/business. Explicit reject so the old URL 404s instead of
    // masking to /dashboard (→ login bounce) via the fallback below.
    { match: { type: 'exact', value: '/about' }, action: 'reject' },
    // Admin-only master-moderation queue → 404 on the master host.
    { match: { type: 'prefix', value: '/moderation' }, action: 'reject' },
  ],
  rootRedirect: '/dashboard',
  canonical: { internalPrefix: '/master', status: 301 },
  // INTENTIONAL: an unmatched path on a staff/master host redirects to /dashboard
  // rather than 404ing. This is same-origin (no cross-host leak) but DOES mask
  // genuine dead links / removed routes from QA — accepted trade so a mistyped
  // staff URL lands somewhere usable. Foreign-context paths still hard-reject via
  // denyRules above; only truly-unknown same-context paths hit this masking redirect.
  fallback: { type: 'redirect', path: '/dashboard' },
}

const ADMIN_POLICY: HostPolicy = {
  hostnames: ['admin.qleex.com', 'admin.localhost'],
  context: 'admin',
  allow: [
    { type: 'exact', value: '/auth' },
    // Staff invite confirm-email + forced first-login password change. Both are
    // pre-/mid-auth landings on the staff host (see features/auth + app/auth).
    { type: 'exact', value: '/auth/confirm-email' },
    { type: 'exact', value: '/auth/change-password' },
    { type: 'exact', value: '/auth/mfa-setup' },
  ],
  rewrites: {
    // The admin "dashboard" content lives at src/app/admin/page.tsx (the admin
    // app root). Unlike master (which has src/app/master/dashboard/), admin
    // does not have a separate /dashboard subdir. Map the canonical staff URL
    // /dashboard → /admin so the rootRedirect chain (admin.localhost/ → /dashboard
    // → rewrite /admin) renders the actual dashboard page instead of 404.
    '/dashboard': '/admin',
    // Sub-page rewrites mirror the master pattern: canonical short URL on the
    // subdomain (`admin.localhost/users`) → internal route (`/admin/users`).
    // Without these, typing a sub-page URL directly falls through to fallback
    // (302 /dashboard) and the returnTo signal is lost. With them, the layout
    // effect can preserve the intended destination via buildLocalAuthUrl(ctx).
    //
    // Payment sub-pages (/payments, /payouts): short rewrites ARE present, but
    // the short forms are ALSO listed in PAYMENT_ROUTES_BY_CONTEXT.admin so the
    // pre-decide Offline-Settlement gate (which runs on the incoming pathname
    // BEFORE any rewrite) still catches them — exactly the master /payouts
    // pattern. Without the rewrite the canonical /admin/payments fell through to
    // the /dashboard fallback once payments were enabled (sidebar/bottom-nav
    // link to both forms).
    '/users': '/admin/users',
    '/analytics': '/admin/analytics',
    '/audit': '/admin/audit',
    '/email-campaigns': '/admin/email-campaigns',
    '/location-quality': '/admin/location-quality',
    '/payments': '/admin/payments',
    '/payouts': '/admin/payouts',
    // Admin OWNS these pages (src/app/admin/{bookings,staff,access-review}).
    // Both AdminSidebar (short paths) and AdminBottomNav (canonical /admin/*)
    // link to them; without these short-path rewrites the sidebar fell into the
    // deny rule (→ client) or the /dashboard fallback. NOTE: /bookings is
    // intentionally REMOVED from denyRules below — a rewrite (Rule 6) fires
    // before deny (Rule 8), and these are admin's own surfaces.
    // (/portfolio + /master-addresses tabs were folded into /users/[id] — their
    //  short paths now fall through to the /dashboard fallback.)
    '/bookings': '/admin/bookings',
    '/staff': '/admin/staff',
    '/access-review': '/admin/access-review',
    '/moderation': '/admin/moderation',
    // Sidebar links to /tickets + /abuse-reports; without these short-path
    // rewrites both fell through to the /dashboard fallback (clicking the nav
    // tab bounced to the dashboard). Pages live at /admin/tickets + /admin/abuse-reports.
    '/tickets': '/admin/tickets',
    '/abuse-reports': '/admin/abuse-reports',
  },
  // Strict cross-context isolation on the privileged host: any path admin does
  // NOT own 404s — a staff session must never be dumped onto the client or
  // master app. (/bookings + /portfolio are admin-owned → rewrites above.)
  denyRules: [
    { match: { type: 'prefix', value: '/master' }, action: 'reject' },
    { match: { type: 'prefix', value: '/masters' }, action: 'reject' },
    { match: { type: 'prefix', value: '/salons' }, action: 'reject' },
    { match: { type: 'exact', value: '/profile' }, action: 'reject' },
    { match: { type: 'exact', value: '/settings/privacy' }, action: 'reject' },
    { match: { type: 'exact', value: '/services' }, action: 'reject' },
    { match: { type: 'exact', value: '/inventory' }, action: 'reject' },
    { match: { type: 'exact', value: '/calendar-sync' }, action: 'reject' },
    { match: { type: 'exact', value: '/tax' }, action: 'reject' },
    { match: { type: 'exact', value: '/content' }, action: 'reject' },
    { match: { type: 'exact', value: '/demand' }, action: 'reject' },
    { match: { type: 'exact', value: '/schedule' }, action: 'reject' },
    { match: { type: 'exact', value: '/salon' }, action: 'reject' },
    // prefix — the master-owned /clients subtree (incl. /clients/import, T1.2) 404s on the admin host
    // too, consistent with the other master short-paths above (was only covered by the fallback).
    { match: { type: 'prefix', value: '/clients' }, action: 'reject' },
    { match: { type: 'exact', value: '/promote' }, action: 'reject' },
    { match: { type: 'exact', value: '/win-back' }, action: 'reject' },
    // Client/master-owned booking chat inbox — 404 on the admin host.
    { match: { type: 'exact', value: '/chats' }, action: 'reject' },
  ],
  rootRedirect: '/dashboard',
  canonical: { internalPrefix: '/admin', status: 301 },
  fallback: { type: 'redirect', path: '/dashboard' },
}

// SUPPORT_POLICY — LOCAL DEV ONLY per audit-2026-05-21 F27 (deferred prod).
// Production `support.qleex.com` DNS A record isn't provisioned yet — when
// it lands, append 'support.qleex.com' to hostnames and remove the caveat.
//
// 2026-05-23: upgraded from a partial dev-passthrough policy to a full
// master/admin-shaped policy so every path on support.localhost wraps the
// support layout — closes the bug where /sad on support hit the global 404
// without the auth-redirect effect. Mirrors the admin pattern: /dashboard
// (canonical staff URL) → /support (the root page is the support
// dashboard); sub-pages get their own rewrite entries; unknown paths fall
// back to /dashboard via the standard fallback chain.
const SUPPORT_POLICY: HostPolicy = {
  hostnames: ['support.qleex.com', 'support.localhost'],
  context: 'support',
  allow: [
    { type: 'exact', value: '/auth' },
    { type: 'exact', value: '/auth/confirm-email' },
    { type: 'exact', value: '/auth/change-password' },
    { type: 'exact', value: '/auth/mfa-setup' },
  ],
  rewrites: {
    '/dashboard': '/support',
    '/tickets': '/support/tickets',
    '/users': '/support/users',
    '/bookings': '/support/bookings',
    '/analytics': '/support/analytics',
    // Short rewrite for the support payouts page; the short form is also in
    // PAYMENT_ROUTES_BY_CONTEXT.support so the pre-decide Offline gate catches
    // it (master /payouts pattern). Without it the sidebar «Выплаты» 404'd.
    '/payouts': '/support/payouts',
    // (legacy note) Payment-related sub-pages stay on canonical /admin/payouts etc. to
    // keep the Offline Settlement Mode gate consistent.
  },
  // Strict cross-context isolation, same as ADMIN: foreign-context paths 404
  // rather than silently 302 to the support dashboard (which masked typos/probes
  // and diverged from the documented isolation contract).
  denyRules: [
    { match: { type: 'prefix', value: '/master' }, action: 'reject' },
    { match: { type: 'prefix', value: '/masters' }, action: 'reject' },
    { match: { type: 'prefix', value: '/salons' }, action: 'reject' },
    { match: { type: 'exact', value: '/profile' }, action: 'reject' },
    { match: { type: 'exact', value: '/settings/privacy' }, action: 'reject' },
    { match: { type: 'exact', value: '/services' }, action: 'reject' },
    { match: { type: 'exact', value: '/inventory' }, action: 'reject' },
    { match: { type: 'exact', value: '/calendar-sync' }, action: 'reject' },
    { match: { type: 'exact', value: '/tax' }, action: 'reject' },
    { match: { type: 'exact', value: '/content' }, action: 'reject' },
    { match: { type: 'exact', value: '/demand' }, action: 'reject' },
    { match: { type: 'exact', value: '/schedule' }, action: 'reject' },
    { match: { type: 'exact', value: '/salon' }, action: 'reject' },
    // prefix so the /clients subtree (e.g. /clients/import, T1.2) 404s on the support host.
    { match: { type: 'prefix', value: '/clients' }, action: 'reject' },
    { match: { type: 'exact', value: '/promote' }, action: 'reject' },
    { match: { type: 'exact', value: '/win-back' }, action: 'reject' },
    // Client/master-owned booking chat inbox — 404 on the support host.
    { match: { type: 'exact', value: '/chats' }, action: 'reject' },
    // Admin-only master-moderation queue → 404 on the support host.
    { match: { type: 'prefix', value: '/moderation' }, action: 'reject' },
  ],
  rootRedirect: '/dashboard',
  canonical: { internalPrefix: '/support', status: 301 },
  fallback: { type: 'redirect', path: '/dashboard' },
}

export const HOST_POLICIES: HostPolicy[] = [CLIENT_POLICY, MASTER_POLICY, ADMIN_POLICY, SUPPORT_POLICY]

// ─── Offline Settlement Mode — payment routes per host context ──────
//
// When NEXT_PUBLIC_PAYMENTS_ENABLED !== 'true', these routes are denied by
// middleware and returned to the per-context fallback. Split by host so the
// fallback stays same-origin (no cross-host redirect hop, no loop).

export const PAYMENT_ROUTES_BY_CONTEXT: Record<
  Exclude<HostContext, 'dev' | 'unknown'>,
  Array<{ type: MatchType; value: string }>
> = {
  client: [
    { type: 'prefix', value: '/profile/cards' },
    { type: 'prefix', value: '/profile/devices' },
    { type: 'prefix', value: '/profile/promo-codes' },
    { type: 'prefix', value: '/profile/gift-cards' },
    { type: 'prefix', value: '/bookings/payment-return' },
  ],
  master: [
    // short paths (rewrite sources) + long paths (canonical targets)
    { type: 'exact', value: '/payouts' },
    { type: 'exact', value: '/packages' },
    { type: 'prefix', value: '/master/payouts' },
    { type: 'prefix', value: '/master/packages' },
  ],
  admin: [
    // short paths (rewrite sources) + canonical targets — both must be gated so
    // the pre-decide Offline check catches the incoming path before any rewrite.
    { type: 'exact', value: '/payments' },
    { type: 'exact', value: '/payouts' },
    { type: 'prefix', value: '/admin/payments' },
    { type: 'prefix', value: '/admin/payouts' },
    { type: 'prefix', value: '/admin/analytics/revenue' },
  ],
  support: [
    { type: 'exact', value: '/payouts' },
    { type: 'prefix', value: '/support/payouts' },
  ],
}

const PAYMENT_FALLBACK_BY_CONTEXT: Record<Exclude<HostContext, 'dev' | 'unknown'>, string> = {
  client: '/',
  master: '/dashboard',
  admin: '/dashboard',
  support: '/dashboard',
}

export function isOfflineSettlementMode(): boolean {
  return process.env.NEXT_PUBLIC_PAYMENTS_ENABLED !== 'true'
}

export function isPaymentPath(
  ctx: Exclude<HostContext, 'dev' | 'unknown'>,
  pathname: string,
): boolean {
  return PAYMENT_ROUTES_BY_CONTEXT[ctx].some(r =>
    r.type === 'exact' ? pathname === r.value : matchesPrefix(pathname, r.value),
  )
}

export function getPaymentFallback(ctx: Exclude<HostContext, 'dev' | 'unknown'>): string {
  return PAYMENT_FALLBACK_BY_CONTEXT[ctx]
}

// ─── Policy lookup ───────────────────────────────────────────────────

const HOSTNAME_TO_POLICY = new Map<string, HostPolicy>()
for (const policy of HOST_POLICIES) {
  for (const hostname of policy.hostnames) {
    HOSTNAME_TO_POLICY.set(hostname, policy)
  }
}

// Return type explicitly excludes 'unknown' — only the dedicated unknown-host
// gate in decideDebug emits ctx='unknown' (Decision.reject branch). All other
// callers should not have to handle the 'unknown' arm.
export function resolveHostContext(hostHeader: string): Exclude<HostContext, 'unknown'> {
  const hostname = stripPort(hostHeader)
  const policy = HOSTNAME_TO_POLICY.get(hostname)
  return policy ? policy.context : 'dev'
}

export function getPolicy(ctx: Exclude<HostContext, 'dev' | 'unknown'>): HostPolicy {
  switch (ctx) {
    case 'client': return CLIENT_POLICY
    case 'master': return MASTER_POLICY
    case 'admin': return ADMIN_POLICY
    case 'support': return SUPPORT_POLICY
  }
}

function getClientHost(): string {
  // Wave 11a — `hostnames[0]` is `string | undefined` under
  // `noUncheckedIndexedAccess`. CLIENT_POLICY.hostnames is a non-empty
  // const tuple by construction (declared with at least one entry); `!`
  // captures that invariant.
  return CLIENT_POLICY.hostnames[0]!
}

/**
 * Origin to use when issuing a cross-subdomain redirect.
 *
 * Default (production / no host hint): `https://<canonical-host>` from
 * policy.hostnames[0].
 *
 * If [currentHostHeader] is provided AND the request is on a localhost
 * variant (e.g. `master.localhost:3000`), this returns the matching
 * localhost variant of the target context (e.g. `http://localhost:3000`
 * for ctx='client'). This keeps cross-subdomain redirects local during
 * `next dev` instead of bouncing the user to qleex.com prod.
 *
 * The host hint is preferred over NODE_ENV because Edge runtime statically
 * inlines NODE_ENV at build time and the value isn't always reliable in
 * deployed environments.
 */
export function getHostOrigin(
  ctx: Exclude<HostContext, 'dev' | 'support' | 'unknown'>,
  currentHostHeader?: string,
): string {
  const policy = getPolicy(ctx)
  if (currentHostHeader != null) {
    const stripped = stripPort(currentHostHeader).toLowerCase()
    if (stripped.endsWith('localhost')) {
      // Preserve the original port so dev runs on :3001 / :3002 stay coherent.
      const port = currentHostHeader.includes(':')
        ? currentHostHeader.split(':')[1]
        : '3000'
      // Pick the localhost variant from policy.hostnames if defined
      // (master / admin policies have one). Client policy lists only
      // `qleex.com` because the bare `localhost` host resolves to `dev`
      // context — fall back to bare `localhost` for that case.
      const localhostVariant =
        policy.hostnames.find((h) => h.endsWith('localhost')) ?? 'localhost'
      return `http://${localhostVariant}:${port}`
    }
  }
  return `https://${policy.hostnames[0]}`
}

// ─── Internal matchers ───────────────────────────────────────────────

export function findRewrite(rewrites: RewriteMap, pathname: string): string | null {
  // Exact match wins — preserves every existing rewrite unchanged.
  const exact = rewrites[pathname]
  if (exact) return exact
  // Section sub-paths: a rewrite key `/users` also owns `/users/{id}`,
  // `/analytics/revenue`, `/email-campaigns/new`, etc. Match on a '/' boundary so
  // `/users` does NOT match `/usersX`, then carry the remainder onto the target
  // (`/users/{id}` → `/admin/users/{id}`). Without this, detail/tab routes fell
  // through to the host fallback → /dashboard.
  for (const [key, target] of Object.entries(rewrites)) {
    if (pathname.startsWith(key + '/')) return target + pathname.slice(key.length)
  }
  return null
}

export function matchDenyRule(rules: DenyRule[], pathname: string): DenyRule | null {
  for (const rule of rules) {
    if (rule.match.type === 'exact' && pathname === rule.match.value) return rule
    if (rule.match.type === 'prefix' && matchesPrefix(pathname, rule.match.value)) return rule
  }
  return null
}

export function buildCanonicalPath(
  canonical: CanonicalRule | null,
  pathname: string,
  rewrites: RewriteMap,
): string | null {
  if (!canonical) return null
  if (!matchesPrefix(pathname, canonical.internalPrefix)) return null
  const shortPath = pathname.slice(canonical.internalPrefix.length) || '/'
  if (shortPath in rewrites) return shortPath
  // A sub-path of a rewritten section is canonical at its short form too
  // (`/admin/users/{id}` → `/users/{id}`). Mirrors findRewrite's prefix match.
  for (const key of Object.keys(rewrites)) {
    if (shortPath.startsWith(key + '/')) return shortPath
  }
  return null
}

export function buildDenyRedirectUrl(
  rule: DenyRedirectRule,
  pathname: string,
  search: string,
  currentHostHeader?: string,
): string {
  const origin = getHostOrigin(rule.target, currentHostHeader)
  let targetPath = pathname
  if (rule.stripPrefix && matchesPrefix(pathname, rule.stripPrefix)) {
    targetPath = pathname.slice(rule.stripPrefix.length) || '/'
  }
  return `${origin}${targetPath}${search}`
}

// ─── ReturnTo ────────────────────────────────────────────────────────

export const RETURN_TO_POLICY: ReturnToPolicy = {
  paramName: 'returnTo',
  maxLength: 256,
  allowedPrefixes: {
    client: ['/masters', '/bookings', '/profile', '/salons', '/notifications', '/tickets', '/settings/privacy'],
    master: ['/dashboard', '/calendar', '/calendar-sync', '/services', '/inventory', '/tax', '/content', '/demand', '/schedule', '/bookings',
             '/portfolio', '/profile', '/salon', '/notifications', '/tickets', '/settings/privacy'],
    admin: ['/dashboard'],
    support: ['/dashboard'],
  },
}

export function sanitizeReturnTo(
  value: string | null | undefined,
  fallback: string,
  hostContext?: Exclude<HostContext, 'dev' | 'unknown'>,
): string {
  if (value == null) return fallback

  // Strip control characters and trim
  const cleaned = value.replace(/[\n\r\t]/g, '').trim()

  if (cleaned.length > RETURN_TO_POLICY.maxLength) return fallback
  if (cleaned.includes('..')) return fallback
  if (cleaned.startsWith('//')) return fallback
  if (/^(https?:|javascript:|data:)/i.test(cleaned)) return fallback
  if (!cleaned.startsWith('/')) return fallback

  // Normalize double slashes in path
  const normalized = cleaned.replace(/\/\//g, '/')

  // Prefix / payment validation runs on the PATH only — the query string and
  // hash are preserved so post-auth lands on the exact filtered sub-page
  // (e.g. `/dashboard?tab=analytics`). `matchesPrefix(normalized, …)` would
  // otherwise reject anything carrying a `?`, silently dropping the query.
  const pathOnly = normalized.split(/[?#]/, 1)[0]!

  // INTENTIONAL (audit 08 LOW, documented-not-changed): when `hostContext` is
  // omitted the per-surface prefix allow-list is skipped and any same-origin
  // path is accepted. This is same-origin-only (the protocol/`..`/`//`/leading-
  // `/` guards above already block cross-origin open-redirect), and every live
  // call site passes a context — so there's no exploitable path today. Left as
  // a permissive default by design rather than forced non-optional; revisit if
  // a future caller relies on it without a context.
  if (hostContext) {
    const allowed = RETURN_TO_POLICY.allowedPrefixes[hostContext]
    const isAllowed = allowed.some(prefix => matchesPrefix(pathOnly, prefix) || pathOnly === prefix)
    if (!isAllowed) return fallback
  }

  // Offline Settlement Mode — reject payment paths so post-login doesn't
  // bounce through the middleware payment-deny redirect and silently drop
  // the user's intent.
  if (hostContext && isOfflineSettlementMode()) {
    if (isPaymentPath(hostContext, pathOnly)) return fallback
  }

  return normalized
}

// ─── decide / decideDebug ────────────────────────────────────────────

export function decideDebug(input: DecideInput): DecisionDebug {
  emitBootLogOnce()
  const host = stripPort(input.hostHeader)

  // Rule 1: passthrough-path (no ctx needed)
  if (isPassthroughPath(input.pathname)) {
    return { decision: { kind: 'next' }, ruleId: 'passthrough-path', ctx: 'dev' }
  }

  // Rule 2: www-redirect (before host resolution).
  // MUST run before unknown-host so `www.qleex.com` strips to `qleex.com`
  // and isn't rejected as unknown.
  const clientHost = getClientHost()
  if (host === `www.${clientHost}`) {
    return {
      decision: {
        kind: 'redirect',
        status: 308,
        location: `https://${clientHost}${input.pathname}${input.search}`,
      },
      ruleId: 'www-redirect',
      ctx: 'client',
    }
  }

  // Rule 2.5: unknown-host gate (kill-switch via UNKNOWN_HOST_MODE env).
  // Position is critical: AFTER passthrough-path (so /api/*, /healthz, /_next/*,
  // /.well-known/*, /robots.txt, /sitemap.xml, /favicon.ico bypass regardless
  // of Host header — see PASSTHROUGH_* lists above) and AFTER www-redirect
  // (so the www-form has a chance to strip first), but BEFORE host-context
  // resolution + dev-passthrough.
  //
  // Modes:
  //   - off       : rule disabled entirely (e.g. local without env set)
  //   - log-only  : default — emit observed-log, pass through to existing
  //                 dev-passthrough behaviour. Use for ≥7-day soak before
  //                 flipping enforce. Observability layer in middleware
  //                 emits the metric/log.
  //   - enforce   : return reject decision → 404 inline page with strict
  //                 security headers (see middleware.applyDecision 'reject').
  const mode = getUnknownHostMode()
  if (mode !== 'off') {
    if (!host || !isKnownHostV2(host)) {
      if (mode === 'enforce') {
        return {
          decision: { kind: 'reject', status: 404, reason: 'unknown-host' },
          ruleId: 'unknown-host',
          ctx: 'unknown',
        }
      }
      // log-only: pass through (existing dev-passthrough will serve client)
      // but tag the response so middleware emits an observability event.
      return {
        decision: { kind: 'next', headers: { 'x-unknown-host-observed': '1' } },
        ruleId: 'unknown-host-observed',
        ctx: 'unknown',
      }
    }
  }

  // Resolve host context
  const ctx = resolveHostContext(input.hostHeader)

  // Rule 2.6: client-auth-removed.
  // The dedicated client auth page (`qleex-id` flow at /auth) was retired
  // 2026-05-23 because clients now log in via inline modals from every
  // page (booking flow, profile, etc.) — see useAuthFlow hook. Visits to
  // /auth on the client subdomain or dev (which simulates the client app)
  // get a same-host 302 to `/`. Staff subdomains (master/admin/support)
  // are unaffected — they have their own dedicated /auth pages with
  // distinct flows.
  if ((ctx === 'client' || ctx === 'dev') && input.pathname === '/auth') {
    // Strip search params: the retired qleex-id page is gone, so any returnTo/
    // from / token query is meaningless on the homepage and would just clutter
    // analytics. If a future flow (magic-link, recovery) needs to carry state,
    // it gets its own dedicated path under /auth/* that's allow-listed here.
    return {
      decision: { kind: 'redirect', status: 302, location: '/' },
      ruleId: 'client-auth-removed',
      ctx,
    }
  }

  // Rule 3: dev-passthrough (only for true dev hosts — support has its own
  // full policy as of 2026-05-23, mirroring master/admin shape).
  if (ctx === 'dev') {
    return { decision: { kind: 'next' }, ruleId: 'dev-passthrough', ctx }
  }

  // Rules 4-9: policy-based
  const policy = getPolicy(ctx)

  // Rule 4: trailing-slash
  if (input.pathname.length > 1 && input.pathname.endsWith('/')) {
    return {
      decision: {
        kind: 'redirect',
        status: 308,
        location: `${input.pathname.slice(0, -1)}${input.search}`,
      },
      ruleId: 'trailing-slash',
      ctx,
    }
  }

  // Rule 5: root-redirect
  if (input.pathname === '/' && policy.rootRedirect) {
    return {
      decision: {
        kind: 'redirect',
        status: 302,
        location: `${policy.rootRedirect}${input.search}`,
      },
      ruleId: 'root-redirect',
      ctx,
    }
  }

  // Rule 6: rewrite
  const rewriteTo = findRewrite(policy.rewrites, input.pathname)
  if (rewriteTo) {
    return {
      decision: {
        kind: 'rewrite',
        destination: `${rewriteTo}${input.search}`,
        headers: { 'x-host-context': ctx },
      },
      ruleId: 'rewrite',
      ctx,
    }
  }

  // Rule 7: canonical
  const canonicalPath = buildCanonicalPath(policy.canonical, input.pathname, policy.rewrites)
  if (canonicalPath) {
    return {
      decision: {
        kind: 'redirect',
        status: 301,
        location: `${canonicalPath}${input.search}`,
      },
      ruleId: 'canonical',
      ctx,
    }
  }

  // Rule 8: deny
  const denyRule = matchDenyRule(policy.denyRules, input.pathname)
  if (denyRule) {
    // reject — cross-context path this host does NOT own → branded 404.
    // Never bounce to another subdomain (privileged-context isolation).
    if (denyRule.action === 'reject') {
      return {
        decision: { kind: 'reject', status: 404, reason: 'cross-context' },
        ruleId: 'deny-reject',
        ctx,
      }
    }
    return {
      decision: {
        kind: 'redirect',
        status: 302,
        // Pass the original host header so cross-subdomain redirects stay
        // on localhost during `next dev`. In prod, hostHeader is on the
        // canonical domain → falls through to the prod branch in
        // getHostOrigin and behaves the same as before.
        location: buildDenyRedirectUrl(denyRule, input.pathname, input.search, input.hostHeader),
      },
      ruleId: 'deny',
      ctx,
    }
  }

  // Rule 9: allow-list check (before fallback). Use the boundary-safe matchesPrefix
  // (not raw startsWith) so a prefix allow like '/m' can't match '/mail'/'/masterz'
  // — same prefix semantics as the deny/canonical checks.
  const isAllowedPath = policy.allow.some(rule =>
    rule.type === 'exact' ? input.pathname === rule.value : matchesPrefix(input.pathname, rule.value),
  )
  if (isAllowedPath) {
    return {
      decision: { kind: 'next', headers: { 'x-host-context': ctx } },
      ruleId: 'allow',
      ctx,
    }
  }

  // Rule 10: fallback
  if (policy.fallback.type === 'redirect') {
    return {
      decision: {
        kind: 'redirect',
        status: 302,
        location: `${policy.fallback.path}${input.search}`,
      },
      ruleId: 'fallback',
      ctx,
    }
  }

  return {
    decision: { kind: 'next', headers: { 'x-host-context': ctx } },
    ruleId: 'fallback',
    ctx,
  }
}

export function decide(input: DecideInput): Decision {
  return decideDebug(input).decision
}
