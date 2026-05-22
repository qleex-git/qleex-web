/**
 * SD-0: routes.ts — Single source of truth for subdomain routing.
 *
 * Subdomains: qleex.com (client), master.qleex.com (master), admin.qleex.com (admin).
 *
 * NOTE: support is a separate product/domain (support.qleex.com),
 * NOT a subset of admin.qleex.com.
 * SD-0 does NOT include any /support/* routing rules.
 * Support host policy will be added when support.qleex.com is ready.
 */

// ─── Types ───────────────────────────────────────────────────────────

export type HostContext = 'client' | 'master' | 'admin' | 'support' | 'dev'

export const FUTURE_HOSTS = {
  support: { hostname: 'support.qleex.com' },
} as const

export type MatchType = 'prefix' | 'exact'

export type Decision =
  | { kind: 'next'; headers?: Record<string, string> }
  | { kind: 'redirect'; status: 301 | 302 | 307 | 308; location: string }
  | { kind: 'rewrite'; destination: string; headers?: Record<string, string> }

export interface DecisionDebug {
  decision: Decision
  ruleId: string
  ctx: HostContext
}

export interface DenyRule {
  match: { type: MatchType; value: string }
  target: Exclude<HostContext, 'dev' | 'support'>
  stripPrefix?: string
}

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
  context: Exclude<HostContext, 'dev' | 'support'>
  allow: AllowRule[]
  rewrites: RewriteMap
  denyRules: DenyRule[]
  rootRedirect: string | null
  canonical: CanonicalRule | null
  fallback: FallbackAction
}

export interface DecideInput {
  hostHeader: string
  pathname: string
  search: string
}

export interface ReturnToPolicy {
  paramName: string
  maxLength: number
  allowedPrefixes: Record<Exclude<HostContext, 'dev'>, string[]>
}

// ─── Helpers ─────────────────────────────────────────────────────────

/** Strip port from host header: 'master.qleex.com:443' → 'master.qleex.com' */
export function stripPort(host: string): string {
  // Wave 11a — `split(':')[0]` is `string | undefined` under
  // `noUncheckedIndexedAccess`, but split() of any string always returns
  // at least one element (the input itself when no separator matches).
  return host.split(':')[0]!.toLowerCase()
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
    { type: 'exact', value: '/auth' },
    { type: 'prefix', value: '/masters' },
    { type: 'prefix', value: '/m' },
    { type: 'exact', value: '/bookings' },
    { type: 'exact', value: '/profile' },
    { type: 'exact', value: '/settings/privacy' },
    { type: 'prefix', value: '/salons' },
  ],
  rewrites: {},
  denyRules: [
    { match: { type: 'prefix', value: '/admin' }, target: 'admin', stripPrefix: '/admin' },
    { match: { type: 'prefix', value: '/master' }, target: 'master', stripPrefix: '/master' },
    { match: { type: 'exact', value: '/dashboard' }, target: 'master' },
    { match: { type: 'exact', value: '/services' }, target: 'master' },
    { match: { type: 'exact', value: '/schedule' }, target: 'master' },
    { match: { type: 'exact', value: '/portfolio' }, target: 'master' },
    { match: { type: 'exact', value: '/salon' }, target: 'master' },
    { match: { type: 'exact', value: '/clients' }, target: 'master' },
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
    { type: 'exact', value: '/settings/privacy' },
  ],
  rewrites: {
    '/dashboard': '/master/dashboard',
    '/services': '/master/services',
    '/schedule': '/master/schedule',
    '/bookings': '/master/bookings',
    '/calendar': '/master/calendar',
    '/clients': '/master/clients',
    '/portfolio': '/master/portfolio',
    '/profile': '/master/profile',
    // No /master/settings/privacy file — page identical для master+client (auth-state based).
    // Master subdomain serves shared /settings/privacy via MASTER_POLICY.allow.
    '/salon': '/master/salon',
    '/payouts': '/master/payouts',
    '/packages': '/master/packages',
    '/analytics': '/master/analytics',
    '/reviews': '/master/reviews',
    '/notifications': '/master/notifications',
    '/tickets': '/master/tickets',
    '/help': '/master/help',
    // Public landing for prospective masters (no auth required —
    // whitelisted in app/master/layout.tsx).
    '/about': '/master/about',
  },
  denyRules: [
    { match: { type: 'prefix', value: '/masters' }, target: 'client' },
    { match: { type: 'prefix', value: '/salons' }, target: 'client' },
    // Shared FAQ surface — lives in the client app router only. Cross-link
    // from /master/about ("Все вопросы — в справочном центре") needs to
    // bounce to the client subdomain instead of falling through to the
    // master /dashboard fallback.
    { match: { type: 'prefix', value: '/help-center' }, target: 'client' },
    { match: { type: 'prefix', value: '/admin' }, target: 'admin', stripPrefix: '/admin' },
  ],
  rootRedirect: '/dashboard',
  canonical: { internalPrefix: '/master', status: 301 },
  fallback: { type: 'redirect', path: '/dashboard' },
}

const ADMIN_POLICY: HostPolicy = {
  hostnames: ['admin.qleex.com', 'admin.localhost'],
  context: 'admin',
  allow: [{ type: 'exact', value: '/auth' }],
  rewrites: {
    '/dashboard': '/admin/dashboard',
  },
  denyRules: [
    { match: { type: 'prefix', value: '/master' }, target: 'master', stripPrefix: '/master' },
    { match: { type: 'prefix', value: '/masters' }, target: 'client' },
    { match: { type: 'prefix', value: '/salons' }, target: 'client' },
    { match: { type: 'exact', value: '/bookings' }, target: 'client' },
    { match: { type: 'exact', value: '/profile' }, target: 'client' },
    { match: { type: 'exact', value: '/settings/privacy' }, target: 'client' },
    { match: { type: 'exact', value: '/services' }, target: 'master' },
    { match: { type: 'exact', value: '/schedule' }, target: 'master' },
    { match: { type: 'exact', value: '/portfolio' }, target: 'master' },
    { match: { type: 'exact', value: '/salon' }, target: 'master' },
  ],
  rootRedirect: '/dashboard',
  canonical: { internalPrefix: '/admin', status: 301 },
  fallback: { type: 'redirect', path: '/dashboard' },
}

// SUPPORT_POLICY — LOCAL DEV ONLY per audit-2026-05-21 F27 (deferred prod).
// Production `support.qleex.com` DNS A record isn't provisioned yet, so
// registering the prod hostname here would create dead routes a manual
// Host header could misroute. `support.localhost` is safe (OS resolves
// *.localhost to 127.0.0.1, no DNS dependency). When prod DNS lands,
// append 'support.qleex.com' to hostnames + remove this caveat block.
//
// Non-trivial routing for ctx='support' is deferred to `dev-passthrough`
// (routes.ts:486) — requests just pass through to Next.js. The only thing
// we need is for `resolveHostContext('support.localhost')` to return
// `'support'` so `src/app/auth/page.tsx:99` renders <SupportAuthPage>.
const SUPPORT_POLICY: HostPolicy = {
  hostnames: ['support.localhost'],
  // `context` field is typed `Exclude<HostContext, 'dev' | 'support'>` to
  // restrict policies the dispatcher in getPolicy() can return. Support is
  // routed via dev-passthrough so this field is never read for support
  // requests — but the type still needs to compile. Cast is contained.
  context: 'support' as never,
  allow: [{ type: 'exact', value: '/auth' }],
  rewrites: {},
  denyRules: [],
  rootRedirect: '/',
  canonical: { internalPrefix: '/support', status: 301 },
  fallback: { type: 'redirect', path: '/' },
}

export const HOST_POLICIES: HostPolicy[] = [CLIENT_POLICY, MASTER_POLICY, ADMIN_POLICY, SUPPORT_POLICY]

// ─── Offline Settlement Mode — payment routes per host context ──────
//
// When NEXT_PUBLIC_PAYMENTS_ENABLED !== 'true', these routes are denied by
// middleware and returned to the per-context fallback. Split by host so the
// fallback stays same-origin (no cross-host redirect hop, no loop).

export const PAYMENT_ROUTES_BY_CONTEXT: Record<
  Exclude<HostContext, 'dev'>,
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
    { type: 'prefix', value: '/admin/payments' },
    { type: 'prefix', value: '/admin/payouts' },
    { type: 'prefix', value: '/admin/analytics/revenue' },
  ],
  support: [
    { type: 'prefix', value: '/support/payouts' },
  ],
}

const PAYMENT_FALLBACK_BY_CONTEXT: Record<Exclude<HostContext, 'dev'>, string> = {
  client: '/',
  master: '/dashboard',
  admin: '/dashboard',
  support: '/dashboard',
}

export function isOfflineSettlementMode(): boolean {
  return process.env.NEXT_PUBLIC_PAYMENTS_ENABLED !== 'true'
}

export function isPaymentPath(
  ctx: Exclude<HostContext, 'dev'>,
  pathname: string,
): boolean {
  return PAYMENT_ROUTES_BY_CONTEXT[ctx].some(r =>
    r.type === 'exact' ? pathname === r.value : matchesPrefix(pathname, r.value),
  )
}

export function getPaymentFallback(ctx: Exclude<HostContext, 'dev'>): string {
  return PAYMENT_FALLBACK_BY_CONTEXT[ctx]
}

// ─── Policy lookup ───────────────────────────────────────────────────

const HOSTNAME_TO_POLICY = new Map<string, HostPolicy>()
for (const policy of HOST_POLICIES) {
  for (const hostname of policy.hostnames) {
    HOSTNAME_TO_POLICY.set(hostname, policy)
  }
}

export function resolveHostContext(hostHeader: string): HostContext {
  const hostname = stripPort(hostHeader)
  const policy = HOSTNAME_TO_POLICY.get(hostname)
  return policy ? policy.context : 'dev'
}

export function getPolicy(ctx: Exclude<HostContext, 'dev' | 'support'>): HostPolicy {
  switch (ctx) {
    case 'client': return CLIENT_POLICY
    case 'master': return MASTER_POLICY
    case 'admin': return ADMIN_POLICY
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
  ctx: Exclude<HostContext, 'dev' | 'support'>,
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
  const dest = rewrites[pathname]
  return dest ?? null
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
  return null
}

export function buildDenyRedirectUrl(
  rule: DenyRule,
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
    master: ['/dashboard', '/calendar', '/services', '/schedule', '/bookings',
             '/portfolio', '/profile', '/salon', '/notifications', '/tickets', '/settings/privacy'],
    admin: ['/dashboard'],
    support: ['/dashboard'],
  },
}

export function sanitizeReturnTo(
  value: string | null | undefined,
  fallback: string,
  hostContext?: Exclude<HostContext, 'dev'>,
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

  if (hostContext) {
    const allowed = RETURN_TO_POLICY.allowedPrefixes[hostContext]
    const isAllowed = allowed.some(prefix => matchesPrefix(normalized, prefix) || normalized === prefix)
    if (!isAllowed) return fallback
  }

  // Offline Settlement Mode — reject payment paths so post-login doesn't
  // bounce through the middleware payment-deny redirect and silently drop
  // the user's intent.
  if (hostContext && isOfflineSettlementMode()) {
    if (isPaymentPath(hostContext, normalized)) return fallback
  }

  return normalized
}

// ─── decide / decideDebug ────────────────────────────────────────────

export function decideDebug(input: DecideInput): DecisionDebug {
  const host = stripPort(input.hostHeader)

  // Rule 1: passthrough-path (no ctx needed)
  if (isPassthroughPath(input.pathname)) {
    return { decision: { kind: 'next' }, ruleId: 'passthrough-path', ctx: 'dev' }
  }

  // Rule 2: www-redirect (before host resolution)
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

  // Resolve host context
  const ctx = resolveHostContext(input.hostHeader)

  // Rule 3: dev-passthrough
  if (ctx === 'dev' || ctx === 'support') {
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

  // Rule 9: allow-list check (before fallback)
  const isAllowedPath = policy.allow.some(rule =>
    rule.type === 'exact' ? input.pathname === rule.value : input.pathname.startsWith(rule.value),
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
