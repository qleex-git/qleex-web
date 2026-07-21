import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  stripPort,
  matchesPrefix,
  isPassthroughPath,
  resolveHostContext,
  getPolicy,
  getHostOrigin,
  findRewrite,
  matchDenyRule,
  buildCanonicalPath,
  buildDenyRedirectUrl,
  sanitizeReturnTo,
  decide,
  decideDebug,
  HOST_POLICIES,
  RETURN_TO_POLICY,
  FUTURE_HOSTS,
  PAYMENT_ROUTES_BY_CONTEXT,
  isOfflineSettlementMode,
  isPaymentPath,
  getPaymentFallback,
  getClientNavModel,
  getClientRootPaths,
  type DecideInput,
} from '../routes'

// ─── Helpers ─────────────────────────────────────────────────────────

describe('stripPort', () => {
  it.each([
    ['master.qleex.com:443', 'master.qleex.com'],
    ['localhost:3000', 'localhost'],
    ['qleex.com', 'qleex.com'],
    ['QLEEX.COM', 'qleex.com'],
    // 2026-05-23 hardening: empty, trailing-dot, uppercase, IPv6-with-port,
    // punycode stays ASCII, non-ASCII rejected to '' (IDN policy: A-label only).
    ['', ''],
    ['qleex.com.', 'qleex.com'],
    ['support.localhost.:3000', 'support.localhost'],
    ['[::1]:3000', '[::1]'],
    ['xn--ttt.localhost', 'xn--ttt.localhost'],
    // Cyrillic IDN: URL parser auto-encodes to punycode A-label. Defence
    // against IDN bypass is at the allowlist layer (unknown-host gate),
    // not stripPort — A-label punycode just isn't in HOST_POLICIES.
    ['кьюлиикс.рф', 'xn--h1aaecc3b7dq.xn--p1ai'],
    ['xn--support-ngg.localhost', 'xn--support-ngg.localhost'],
  ])('stripPort(%s) → %s', (input, expected) => {
    expect(stripPort(input)).toBe(expected)
  })

  it('stripPort property: never throws on arbitrary input', () => {
    // 50 iterations of random byte garbage → output is empty or all-ASCII,
    // and the call itself never throws. Covers fuzz-class regressions.
    const samples = [
      '\x00\x01\x02', '..', '...', ':::', 'a:b:c:d:e:f', '[fe80::1%eth0]:3000',
      'A'.repeat(300), 'host with spaces', '0.0.0.0', '255.255.255.255',
      'sub.sub.sub.sub.sub.example.com', '@@@', '?#&', 'host\r\nX-Evil: 1',
      '\\n\\r', 'localhost.', '.localhost', '​​host', '😀', 'ÄÖÜ',
    ]
    for (const s of samples) {
      const out = stripPort(s)
      expect(typeof out).toBe('string')
      expect(out === '' || /^[\x00-\x7f]+$/.test(out)).toBe(true)
    }
  })
})

describe('matchesPrefix', () => {
  it.each([
    ['/master', '/master', true],
    ['/master/dashboard', '/master', true],
    ['/master/', '/master', true],
    ['/masters', '/master', false],
    ['/masterclass', '/master', false],
  ])('matchesPrefix(%s, %s) → %s', (pathname, prefix, expected) => {
    expect(matchesPrefix(pathname, prefix)).toBe(expected)
  })
})

describe('isPassthroughPath', () => {
  it.each([
    ['/_next/static/chunk.js', true],
    ['/api/v1/auth', true],
    ['/sw.js', true],
    ['/healthz', true],
    ['/apple-app-site-association', true],
    ['/.well-known/acme-challenge/xxx', true],
    ['/__nextjs_original-stack-frame', true],
    ['/opengraph-image', true],
    ['/manifest.webmanifest', true],
    ['/icons/192.png', true],
    ['/dashboard', false],
    ['/masters', false],
  ])('isPassthroughPath(%s) → %s', (pathname, expected) => {
    expect(isPassthroughPath(pathname)).toBe(expected)
  })
})

describe('resolveHostContext', () => {
  it.each([
    ['qleex.com', 'client'],
    ['master.qleex.com', 'master'],
    ['admin.qleex.com', 'admin'],
    ['localhost:3000', 'dev'],
    ['www.qleex.com', 'dev'],
    ['www.master.qleex.com', 'dev'],
    ['staging.internal:8080', 'dev'],
    ['', 'dev'],
  ] as const)('resolveHostContext(%s) → %s', (host, expected) => {
    expect(resolveHostContext(host)).toBe(expected)
  })
})

describe('matchDenyRule', () => {
  // Client denyRules are all `action: 'reject'` (strict cross-context 404).
  const rules = getPolicy('client').denyRules

  it('exact match → reject', () => {
    expect(matchDenyRule(rules, '/dashboard')).not.toBeNull()
    expect(matchDenyRule(rules, '/dashboard')!.action).toBe('reject')
  })

  it('prefix match → reject', () => {
    expect(matchDenyRule(rules, '/admin')).not.toBeNull()
    expect(matchDenyRule(rules, '/admin')!.action).toBe('reject')
  })

  it('prefix + subpath', () => {
    expect(matchDenyRule(rules, '/admin/users')).not.toBeNull()
    expect(matchDenyRule(rules, '/admin/users')!.action).toBe('reject')
  })

  it('no match (path the client owns)', () => {
    expect(matchDenyRule(rules, '/bookings')).toBeNull()
  })

  it('/masters NOT matched by /master prefix', () => {
    // /master prefix deny exists, but /masters should NOT match it
    expect(matchDenyRule(rules, '/masters')).toBeNull()
  })

  it('redirect-deny primitive still matches when a policy uses it', () => {
    // The redirect arm is retained as a capability (no policy currently emits
    // it, but buildDenyRedirectUrl + the deny branch stay tested). Construct a
    // redirect rule ad-hoc to prove matchDenyRule handles both arms.
    const redirectRules = [
      { match: { type: 'exact' as const, value: '/legacy' }, target: 'master' as const },
    ]
    const hit = matchDenyRule(redirectRules, '/legacy')
    expect(hit).not.toBeNull()
    expect(hit!.action ?? 'redirect').toBe('redirect')
  })
})

describe('buildDenyRedirectUrl', () => {
  it('with stripPrefix: /admin/users → /users', () => {
    const rule = { match: { type: 'prefix' as const, value: '/admin' }, target: 'admin' as const, stripPrefix: '/admin' }
    expect(buildDenyRedirectUrl(rule, '/admin/users', '')).toBe('https://admin.qleex.com/users')
  })

  it('with stripPrefix root: /admin → /', () => {
    const rule = { match: { type: 'prefix' as const, value: '/admin' }, target: 'admin' as const, stripPrefix: '/admin' }
    expect(buildDenyRedirectUrl(rule, '/admin', '')).toBe('https://admin.qleex.com/')
  })

  it('without stripPrefix', () => {
    const rule = { match: { type: 'exact' as const, value: '/dashboard' }, target: 'master' as const }
    expect(buildDenyRedirectUrl(rule, '/dashboard', '')).toBe('https://master.qleex.com/dashboard')
  })

  it('strip safety: /admins with strip /admin → no strip (matchesPrefix false)', () => {
    const rule = { match: { type: 'prefix' as const, value: '/admin' }, target: 'admin' as const, stripPrefix: '/admin' }
    expect(buildDenyRedirectUrl(rule, '/admins', '')).toBe('https://admin.qleex.com/admins')
  })
})

describe('buildCanonicalPath', () => {
  const masterRewrites = getPolicy('master').rewrites
  const masterCanonical = getPolicy('master').canonical

  it('/master/dashboard → /dashboard (in rewrites)', () => {
    expect(buildCanonicalPath(masterCanonical, '/master/dashboard', masterRewrites)).toBe('/dashboard')
  })

  it('/master/bookings/123 → /bookings/123 (sub-path of a rewritten section is canonical at its short form)', () => {
    expect(buildCanonicalPath(masterCanonical, '/master/bookings/123', masterRewrites)).toBe('/bookings/123')
  })

  it('/master/unknown → null', () => {
    expect(buildCanonicalPath(masterCanonical, '/master/unknown', masterRewrites)).toBeNull()
  })

  it('canonical=null → null', () => {
    expect(buildCanonicalPath(null, '/master/dashboard', masterRewrites)).toBeNull()
  })
})

describe('findRewrite', () => {
  const rewrites = getPolicy('master').rewrites

  it('exact key match', () => {
    expect(findRewrite(rewrites, '/dashboard')).toBe('/master/dashboard')
  })

  it('Продвижение hub + cabinet sub-tabs rewrite on the master subdomain', () => {
    expect(findRewrite(rewrites, '/promote')).toBe('/master/promote')
    // /profile rewrite is a prefix → nested cabinet tabs carry through.
    expect(findRewrite(rewrites, '/profile/security')).toBe('/master/profile/security')
    expect(findRewrite(rewrites, '/profile/notifications')).toBe('/master/profile/notifications')
    expect(findRewrite(rewrites, '/profile/privacy')).toBe('/master/profile/privacy')
  })

  it('/promote is rejected (404) on every non-master host — no denylist drift', () => {
    for (const ctx of ['client', 'admin', 'support'] as const) {
      expect(matchDenyRule(getPolicy(ctx).denyRules, '/promote')?.action).toBe('reject')
    }
  })

  it('/win-back rewrites on master and is rejected (404) on every non-master host', () => {
    expect(findRewrite(rewrites, '/win-back')).toBe('/master/win-back')
    for (const ctx of ['client', 'admin', 'support'] as const) {
      expect(matchDenyRule(getPolicy(ctx).denyRules, '/win-back')?.action).toBe('reject')
    }
  })

  it('/inventory rewrites on master (#11) and is rejected (404) on every non-master host', () => {
    expect(findRewrite(rewrites, '/inventory')).toBe('/master/inventory')
    // sub-paths carry through (per-service BOM editor lives under /inventory)
    expect(findRewrite(rewrites, '/inventory/x')).toBe('/master/inventory/x')
    for (const ctx of ['client', 'admin', 'support'] as const) {
      expect(matchDenyRule(getPolicy(ctx).denyRules, '/inventory')?.action).toBe('reject')
    }
  })

  it('/tax rewrites on master (Tier 2 #6 налог-копилка) and is rejected (404) on every non-master host', () => {
    expect(findRewrite(rewrites, '/tax')).toBe('/master/tax')
    for (const ctx of ['client', 'admin', 'support'] as const) {
      expect(matchDenyRule(getPolicy(ctx).denyRules, '/tax')?.action).toBe('reject')
    }
  })

  it('/content rewrites on master (Tier 2 #2 контент-студия) and is rejected (404) on every non-master host', () => {
    expect(findRewrite(rewrites, '/content')).toBe('/master/content')
    for (const ctx of ['client', 'admin', 'support'] as const) {
      expect(matchDenyRule(getPolicy(ctx).denyRules, '/content')?.action).toBe('reject')
    }
  })

  it('/demand rewrites on master (Tier 2 #10 карта спроса) and is rejected (404) on every non-master host', () => {
    expect(findRewrite(rewrites, '/demand')).toBe('/master/demand')
    for (const ctx of ['client', 'admin', 'support'] as const) {
      expect(matchDenyRule(getPolicy(ctx).denyRules, '/demand')?.action).toBe('reject')
    }
  })

  it('/clients/import (T1.2 import wizard) carries through the /clients master rewrite + is rejected (404) on every non-master host', () => {
    // /clients is already a master rewrite, so the import sub-path carries through automatically.
    expect(findRewrite(rewrites, '/clients/import')).toBe('/master/clients/import')
    // The cross-context deny is a PREFIX on /clients (not just the bare exact), so the subtree 404s.
    for (const ctx of ['client', 'admin', 'support'] as const) {
      expect(matchDenyRule(getPolicy(ctx).denyRules, '/clients/import')?.action).toBe('reject')
      expect(matchDenyRule(getPolicy(ctx).denyRules, '/clients')?.action).toBe('reject')
    }
  })

  it('no match', () => {
    expect(findRewrite(rewrites, '/unknown')).toBeNull()
  })

  it('prefix sub-path carries the remainder onto the target', () => {
    expect(findRewrite(rewrites, '/bookings/123')).toBe('/master/bookings/123')
    expect(findRewrite(getPolicy('admin').rewrites, '/users/abc')).toBe('/admin/users/abc')
    expect(findRewrite(getPolicy('support').rewrites, '/users/abc')).toBe('/support/users/abc')
  })

  it('slash boundary — a key does NOT match a longer un-delimited path', () => {
    expect(findRewrite(rewrites, '/dashboardX')).toBeNull()
    expect(findRewrite(getPolicy('admin').rewrites, '/usersX')).toBeNull()
  })

  it('admin sidebar tabs /tickets + /abuse-reports have rewrites (else they bounce to /dashboard)', () => {
    const admin = getPolicy('admin').rewrites
    expect(findRewrite(admin, '/tickets')).toBe('/admin/tickets')
    expect(findRewrite(admin, '/tickets/abc')).toBe('/admin/tickets/abc')
    expect(findRewrite(admin, '/abuse-reports')).toBe('/admin/abuse-reports')
    expect(findRewrite(admin, '/abuse-reports/abc')).toBe('/admin/abuse-reports/abc')
  })

  it('client host (empty rewrites) never matches', () => {
    expect(findRewrite(getPolicy('client').rewrites, '/users/123')).toBeNull()
  })
})

// ─── sanitizeReturnTo ────────────────────────────────────────────────

describe('sanitizeReturnTo', () => {
  const fallback = '/'

  it('null → fallback', () => {
    expect(sanitizeReturnTo(null, fallback)).toBe(fallback)
  })

  it('undefined → fallback', () => {
    expect(sanitizeReturnTo(undefined, fallback)).toBe(fallback)
  })

  it('valid path → pass through', () => {
    expect(sanitizeReturnTo('/dashboard', fallback)).toBe('/dashboard')
  })

  it('https://evil.com → fallback', () => {
    expect(sanitizeReturnTo('https://evil.com', fallback)).toBe(fallback)
  })

  it('//evil.com → fallback', () => {
    expect(sanitizeReturnTo('//evil.com', fallback)).toBe(fallback)
  })

  it('javascript:alert(1) → fallback', () => {
    expect(sanitizeReturnTo('javascript:alert(1)', fallback)).toBe(fallback)
  })

  it('data:text/html,... → fallback', () => {
    expect(sanitizeReturnTo('data:text/html,<h1>x</h1>', fallback)).toBe(fallback)
  })

  it('relative path (no /) → fallback', () => {
    expect(sanitizeReturnTo('relative/path', fallback)).toBe(fallback)
  })

  it('control chars cleaned', () => {
    expect(sanitizeReturnTo('\n/dashboard\r', fallback)).toBe('/dashboard')
  })

  it('too long → fallback', () => {
    const long = '/' + 'a'.repeat(300)
    expect(sanitizeReturnTo(long, fallback)).toBe(fallback)
  })

  it('path traversal (..) → fallback', () => {
    expect(sanitizeReturnTo('/masters/../admin', fallback)).toBe(fallback)
  })

  it('with hostContext: client + /masters/123 → allowed', () => {
    expect(sanitizeReturnTo('/masters/123', fallback, 'client')).toBe('/masters/123')
  })

  it('with hostContext: client + /admin/dashboard → fallback (not in client allowlist)', () => {
    expect(sanitizeReturnTo('/admin/dashboard', fallback, 'client')).toBe(fallback)
  })

  it('with hostContext: support + /dashboard → allowed', () => {
    expect(sanitizeReturnTo('/dashboard', fallback, 'support')).toBe('/dashboard')
  })

  it('with hostContext: support + /masters → fallback (not in support allowlist)', () => {
    expect(sanitizeReturnTo('/masters', fallback, 'support')).toBe(fallback)
  })

  it('backslash \\\\evil.com → fallback (no leading /)', () => {
    expect(sanitizeReturnTo('\\\\evil.com', fallback)).toBe(fallback)
  })

  it('encoded scheme-relative %2F%2Fevil.com → fallback (no leading /)', () => {
    // Raw string (not URL-decoded): does not start with /
    expect(sanitizeReturnTo('%2F%2Fevil.com', fallback)).toBe(fallback)
  })

  it('encoded backslash /%5C%5Cevil.com → passes (valid relative path starting with /)', () => {
    // Raw string starts with / and is just a path on same domain
    expect(sanitizeReturnTo('/%5C%5Cevil.com', fallback)).toBe('/%5C%5Cevil.com')
  })

  it('preserves the query string when the PATH is allowed', () => {
    // Validation runs on the path only; the query survives so post-auth lands
    // on the exact filtered sub-page.
    expect(sanitizeReturnTo('/dashboard?tab=analytics', fallback, 'admin'))
      .toBe('/dashboard?tab=analytics')
    expect(sanitizeReturnTo('/calendar?view=week', fallback, 'master'))
      .toBe('/calendar?view=week')
  })

  it('rejects a query-bearing returnTo when the PATH is not allowed', () => {
    expect(sanitizeReturnTo('/admin/users?status=pending', fallback, 'admin')).toBe(fallback)
  })

  it('preserves a hash fragment when the path is allowed', () => {
    expect(sanitizeReturnTo('/dashboard#section', fallback, 'support')).toBe('/dashboard#section')
  })
})

// ─── Route matrix (tabular) ─────────────────────────────────────────

interface RouteCase {
  host: string
  path: string
  search?: string
  expected: {
    ruleId: string
    kind: 'next' | 'redirect' | 'rewrite' | 'reject'
    status?: number
    location?: string
    destination?: string
  }
}

const ROUTE_MATRIX: RouteCase[] = [
  // ── Client host ──────────────────────────────────────────────────
  // Allow (allow-list next)
  { host: 'qleex.com', path: '/', expected: { ruleId: 'allow', kind: 'next' } },
  // 2026-05-23: /auth on client (qleex-id) was retired — middleware now
  // redirects to /. Staff /auth (master/admin/support) still allows.
  { host: 'qleex.com', path: '/auth', expected: { ruleId: 'client-auth-removed', kind: 'redirect', status: 302, location: '/' } },
  { host: 'qleex.com', path: '/masters', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/masters/123', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/bookings', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/chats', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/profile', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/salons/5', expected: { ruleId: 'allow', kind: 'next' } },
  // Deny → reject (strict cross-context 404; master/admin paths are NOT redirected)
  { host: 'qleex.com', path: '/dashboard', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/services', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/schedule', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/portfolio', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/salon', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/clients', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // T1.2 client-import wizard: master rewrite (sub-path of /clients) + 404 on every non-master host.
  { host: 'qleex.com', path: '/clients/import', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'master.qleex.com', path: '/clients/import', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/clients/import' } },
  { host: 'admin.qleex.com', path: '/clients/import', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'support.localhost', path: '/clients/import', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // Deny → reject (prefix /master, /admin)
  { host: 'qleex.com', path: '/master/dashboard', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/master/services', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/admin/dashboard', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/admin/users', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // Foreign short-paths (master/admin-owned, no client route) → reject, not allow.
  { host: 'qleex.com', path: '/analytics', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/payouts', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/staff', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/team-chat', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/moderation', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/inventory', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // Real client routes must STILL pass through (not collide with the denylist).
  { host: 'qleex.com', path: '/about', expected: { ruleId: 'fallback', kind: 'next' } },
  // /reviews — the public social-proof wall. On the CLIENT host it must resolve to the
  // client page (src/app/reviews). It is UNLINKED from the nav (dark 2026-07-21) but must
  // stay routable, so this case guards the client arm of the host-split against denylist drift.
  { host: 'qleex.com', path: '/reviews', expected: { ruleId: 'fallback', kind: 'next' } },
  { host: 'qleex.com', path: '/notifications', expected: { ruleId: 'fallback', kind: 'next' } },
  // Referral programme (/profile/referrals) — authed CLIENT surface. It is NOT a payment
  // route (the invite/reward promo codes live behind their own honesty copy), so it must
  // stay reachable in Offline Settlement Mode unlike /profile/promo-codes.
  { host: 'qleex.com', path: '/profile/referrals', expected: { ruleId: 'fallback', kind: 'next' } },
  { host: 'master.qleex.com', path: '/profile/referrals', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/profile/referrals' } },
  { host: 'admin.qleex.com', path: '/profile/referrals', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  { host: 'support.qleex.com', path: '/profile/referrals', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },

  // ── Master host ──────────────────────────────────────────────────
  // Rewrite: 8 short routes
  { host: 'master.qleex.com', path: '/dashboard', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/dashboard' } },
  { host: 'master.qleex.com', path: '/services', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/services' } },
  { host: 'master.qleex.com', path: '/inventory', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/inventory' } },
  { host: 'master.qleex.com', path: '/schedule', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/schedule' } },
  { host: 'master.qleex.com', path: '/bookings', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/bookings' } },
  { host: 'master.qleex.com', path: '/portfolio', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/portfolio' } },
  { host: 'master.qleex.com', path: '/profile', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/profile' } },
  // /reviews is host-polymorphic: client host → the public showcase page (case above),
  // master host → the master's own reviews inbox. Neither enabling nor re-darkening the
  // public wall may repoint the master short-path; these cases pin both arms together.
  { host: 'master.qleex.com', path: '/reviews', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/reviews' } },
  // Admin/support own no /reviews surface — they fall through to the dashboard redirect.
  { host: 'admin.qleex.com', path: '/reviews', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  { host: 'support.qleex.com', path: '/reviews', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  { host: 'master.qleex.com', path: '/salon', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/salon' } },
  // Sidebar pages that previously fell through to the /dashboard fallback.
  { host: 'master.qleex.com', path: '/team-chat', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/team-chat' } },
  { host: 'master.qleex.com', path: '/chats', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/chats' } },
  { host: 'master.qleex.com', path: '/fns-partner', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/fns-partner' } },
  // Root redirect
  { host: 'master.qleex.com', path: '/', expected: { ruleId: 'root-redirect', kind: 'redirect', status: 302, location: '/dashboard' } },
  // Allow: /auth → allow next
  { host: 'master.qleex.com', path: '/auth', expected: { ruleId: 'allow', kind: 'next' } },
  // Canonical
  { host: 'master.qleex.com', path: '/master/dashboard', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/dashboard' } },
  { host: 'master.qleex.com', path: '/master/salon', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/salon' } },
  { host: 'master.qleex.com', path: '/master/inventory', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/inventory' } },
  // Deny → reject (strict cross-context 404)
  { host: 'master.qleex.com', path: '/masters', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'master.qleex.com', path: '/masters/123', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'master.qleex.com', path: '/salons/5', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'master.qleex.com', path: '/admin/dashboard', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // /help-center is SHARED (articles "для клиентов и мастеров"); allowed on master
  // so the master help page + topic cards resolve instead of 404.
  { host: 'master.qleex.com', path: '/help-center', expected: { ruleId: 'allow', kind: 'next' } },
  // Retired landing — /about 404s (moved to qleex.com/business), NOT masked to /dashboard.
  { host: 'master.qleex.com', path: '/about', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // Admin-only master-moderation queue 404s on the master host.
  { host: 'master.qleex.com', path: '/moderation', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // Fallback redirect
  { host: 'master.qleex.com', path: '/unknown', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },

  // ── Admin host ───────────────────────────────────────────────────
  // Rewrite
  { host: 'admin.qleex.com', path: '/dashboard', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin' } },
  // Admin-owned short paths (sidebar/bottom-nav link to these) → rewrite to /admin/*
  { host: 'admin.qleex.com', path: '/bookings', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/bookings' } },
  // /portfolio + /master-addresses tabs were folded into /users/[id]; their short
  // paths no longer rewrite — they fall through to the /dashboard fallback.
  { host: 'admin.qleex.com', path: '/portfolio', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  { host: 'admin.qleex.com', path: '/staff', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/staff' } },
  { host: 'admin.qleex.com', path: '/access-review', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/access-review' } },
  { host: 'admin.qleex.com', path: '/master-addresses', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  { host: 'admin.qleex.com', path: '/moderation', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/moderation' } },
  // Section SUB-PATHS (detail pages + analytics tabs) — prefix-aware rewrite/canonical.
  // Short form → rewrite to the internal detail route:
  { host: 'admin.qleex.com', path: '/users/abc123', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/users/abc123' } },
  { host: 'admin.qleex.com', path: '/analytics/revenue', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/analytics/revenue' } },
  { host: 'admin.qleex.com', path: '/email-campaigns/new', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/email-campaigns/new' } },
  // Full internal form → canonical 301 down to the short form (then re-rewritten):
  { host: 'admin.qleex.com', path: '/admin/users/abc123', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/users/abc123' } },
  { host: 'admin.qleex.com', path: '/admin/analytics/revenue', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/analytics/revenue' } },
  // Payment short paths rewrite (the Offline gate, tested via isPaymentPath, runs
  // pre-decide so it still catches these incoming paths).
  { host: 'admin.qleex.com', path: '/payments', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/payments' } },
  { host: 'admin.qleex.com', path: '/payouts', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/payouts' } },
  // Root redirect
  { host: 'admin.qleex.com', path: '/', expected: { ruleId: 'root-redirect', kind: 'redirect', status: 302, location: '/dashboard' } },
  // Allow: /auth → allow next
  { host: 'admin.qleex.com', path: '/auth', expected: { ruleId: 'allow', kind: 'next' } },
  // Canonical (internal /admin/* → short form)
  { host: 'admin.qleex.com', path: '/admin/dashboard', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/dashboard' } },
  { host: 'admin.qleex.com', path: '/admin/bookings', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/bookings' } },
  // /portfolio rewrite removed → /admin/portfolio no longer canonicalizes; folds to fallback.
  { host: 'admin.qleex.com', path: '/admin/portfolio', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  // Deny → reject (strict cross-context 404 — privileged host never bounces out)
  { host: 'admin.qleex.com', path: '/masters', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'admin.qleex.com', path: '/profile', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'admin.qleex.com', path: '/settings/privacy', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'admin.qleex.com', path: '/master/dashboard', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'admin.qleex.com', path: '/services', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'admin.qleex.com', path: '/inventory', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'admin.qleex.com', path: '/schedule', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'admin.qleex.com', path: '/salon', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'admin.qleex.com', path: '/chats', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // Fallback redirect (unknown path with no deny match)
  { host: 'admin.qleex.com', path: '/random', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  // /help-center is shared only on master (which has a help surface). Staff hosts
  // have no help link to it → the fallback masks unknown paths to /dashboard.
  { host: 'admin.qleex.com', path: '/help-center', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  { host: 'support.qleex.com', path: '/help-center', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },

  // ── Support host (strict cross-context isolation, same as admin) ──
  { host: 'support.localhost', path: '/master/dashboard', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'support.localhost', path: '/masters', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'support.localhost', path: '/profile', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'support.localhost', path: '/services', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'support.localhost', path: '/clients', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'support.localhost', path: '/chats', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'support.localhost', path: '/moderation', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },

  // ── Dev ──────────────────────────────────────────────────────────
  { host: 'localhost:3000', path: '/dashboard', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: 'localhost:3000', path: '/master/dashboard', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: 'localhost:3000', path: '/admin/users', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: 'localhost:3000', path: '/masters', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: 'localhost:3000', path: '/', expected: { ruleId: 'dev-passthrough', kind: 'next' } },

  // ── www ──────────────────────────────────────────────────────────
  { host: 'www.qleex.com', path: '/masters', expected: { ruleId: 'www-redirect', kind: 'redirect', status: 308, location: 'https://qleex.com/masters' } },
  { host: 'www.qleex.com', path: '/', expected: { ruleId: 'www-redirect', kind: 'redirect', status: 308, location: 'https://qleex.com/' } },
  // 2026-05-23: www.<unknown-subdomain> now caught by unknown-host gate
  // in log-only mode (intentional snapshot change — see plan V4 §Verification).
  { host: 'www.master.qleex.com', path: '/dashboard', expected: { ruleId: 'unknown-host', kind: 'reject', status: 404 } },

  // ── Trailing slash ───────────────────────────────────────────────
  { host: 'qleex.com', path: '/dashboard/', expected: { ruleId: 'trailing-slash', kind: 'redirect', status: 308, location: '/dashboard' } },
  { host: 'master.qleex.com', path: '/dashboard/', expected: { ruleId: 'trailing-slash', kind: 'redirect', status: 308, location: '/dashboard' } },

  // ── Query string ─────────────────────────────────────────────────
  { host: 'master.qleex.com', path: '/master/dashboard', search: '?tab=week', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/dashboard?tab=week' } },
  { host: 'qleex.com', path: '/dashboard', search: '?source=pwa', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/admin/users', search: '?x=1', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/admin', search: '?x=1', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'master.qleex.com', path: '/dashboard', search: '?tab=stats', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/dashboard?tab=stats' } },
  { host: 'www.qleex.com', path: '/masters', search: '?city=ekb', expected: { ruleId: 'www-redirect', kind: 'redirect', status: 308, location: 'https://qleex.com/masters?city=ekb' } },

  // ── Passthrough ──────────────────────────────────────────────────
  { host: 'qleex.com', path: '/_next/static/chunk.js', expected: { ruleId: 'passthrough-path', kind: 'next' } },
  { host: 'master.qleex.com', path: '/api/v1/auth', expected: { ruleId: 'passthrough-path', kind: 'next' } },
  { host: 'admin.qleex.com', path: '/sw.js', expected: { ruleId: 'passthrough-path', kind: 'next' } },
  { host: 'qleex.com', path: '/healthz', expected: { ruleId: 'passthrough-path', kind: 'next' } },
  { host: 'qleex.com', path: '/manifest.webmanifest', expected: { ruleId: 'passthrough-path', kind: 'next' } },
  { host: 'qleex.com', path: '/.well-known/acme-challenge/xxx', expected: { ruleId: 'passthrough-path', kind: 'next' } },
  { host: 'qleex.com', path: '/apple-app-site-association', expected: { ruleId: 'passthrough-path', kind: 'next' } },
  { host: 'qleex.com', path: '/opengraph-image', expected: { ruleId: 'passthrough-path', kind: 'next' } },

  // ── Prefix collisions ───────────────────────────────────────────
  // /master → deny-reject (404), /masters → allow — DIFFERENT!
  { host: 'qleex.com', path: '/master', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/masters', expected: { ruleId: 'allow', kind: 'next' } },
  // /admin → deny-reject (404), /admins → fallback (allow next on client)
  { host: 'qleex.com', path: '/admin', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/admins', expected: { ruleId: 'fallback', kind: 'next' } },
  // master: /master/bookings/123 → canonical 301 to short form (sub-path of a rewritten section now routes to the detail page)
  { host: 'master.qleex.com', path: '/master/bookings/123', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/bookings/123' } },
  // master: /masterclass → NOT matchesPrefix '/master' → deny? no → fallback
  { host: 'master.qleex.com', path: '/masterclass', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  // /salon → deny-reject (404), /salons/5 → allow — DIFFERENT!
  { host: 'qleex.com', path: '/salon', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  { host: 'qleex.com', path: '/salons/5', expected: { ruleId: 'allow', kind: 'next' } },

  // ── Canonical edge ──────────────────────────────────────────────
  // client /master/dashboard → deny-reject (404, not canonical, not redirect)
  { host: 'qleex.com', path: '/master/dashboard', expected: { ruleId: 'deny-reject', kind: 'reject', status: 404 } },
  // master /master/bookings/123 → canonical 301 to short form (sub-path routes to detail)
  { host: 'master.qleex.com', path: '/master/bookings/123', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/bookings/123' } },

  // ── Port strip ──────────────────────────────────────────────────
  { host: 'qleex.com:443', path: '/masters', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'master.qleex.com:3000', path: '/dashboard', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/dashboard' } },

  // ── Unknown host (2026-05-23: now caught by unknown-host gate in
  // log-only mode by default → 'unknown-host-observed' with x-unknown-host-observed
  // tag header. Enforce mode separately tested in 'unknown-host gate' describe.)
  { host: 'staging.internal:8080', path: '/admin', expected: { ruleId: 'unknown-host', kind: 'reject', status: 404 } },
  { host: '', path: '/', expected: { ruleId: 'unknown-host', kind: 'reject', status: 404 } },
]

describe('route matrix', () => {
  it.each(
    ROUTE_MATRIX.map((c, i) => [
      `[${i}] ${c.host}${c.path}${c.search || ''} → ${c.expected.ruleId} (${c.expected.kind})`,
      c,
    ] as const)
  )('%s', (_, c) => {
    const result = decideDebug({
      hostHeader: c.host,
      pathname: c.path,
      search: c.search || '',
    })

    expect(result.ruleId).toBe(c.expected.ruleId)
    expect(result.decision.kind).toBe(c.expected.kind)

    if (c.expected.status && result.decision.kind === 'redirect') {
      expect(result.decision.status).toBe(c.expected.status)
    }

    if (c.expected.location && result.decision.kind === 'redirect') {
      expect(result.decision.location).toBe(c.expected.location)
    }

    if (c.expected.destination && result.decision.kind === 'rewrite') {
      expect(result.decision.destination).toBe(c.expected.destination)
    }
  })
})

// ─── Snapshot ────────────────────────────────────────────────────────

describe('snapshot', () => {
  it('route matrix snapshot', () => {
    const matrix = ROUTE_MATRIX.map(c => {
      const result = decideDebug({
        hostHeader: c.host,
        pathname: c.path,
        search: c.search || '',
      })
      return {
        input: `${c.host}${c.path}${c.search || ''}`,
        ruleId: result.ruleId,
        kind: result.decision.kind,
        ...(result.decision.kind === 'redirect' ? { status: result.decision.status, location: result.decision.location } : {}),
        ...(result.decision.kind === 'rewrite' ? { destination: result.decision.destination } : {}),
      }
    })
    expect(matrix).toMatchSnapshot()
  })
})

// ─── Rule coverage ───────────────────────────────────────────────────

describe('rule coverage', () => {
  it('every rule ID is hit by at least one test case', () => {
    const hitRules = new Set(
      ROUTE_MATRIX.map(c =>
        decideDebug({
          hostHeader: c.host,
          pathname: c.path,
          search: c.search || '',
        }).ruleId
      )
    )
    // Rule coverage source of truth: exported RULE_IDS from routes.ts. Any new
    // rule MUST add a ROUTE_MATRIX case (or be excluded explicitly here with a
    // reason). 'unknown-host-observed' is tested separately in its dedicated
    // describe block (stubbed env). 'deny' (the cross-host REDIRECT arm) is a
    // retained primitive that NO policy currently emits — every cross-context
    // path now rejects (404) for strict subdomain isolation; the redirect arm
    // stays covered by the buildDenyRedirectUrl + matchDenyRule unit tests.
    expect(hitRules).toEqual(new Set([
      'passthrough-path',
      'www-redirect',
      'unknown-host',
      'client-auth-removed',
      'dev-passthrough',
      'trailing-slash',
      'root-redirect',
      'rewrite',
      'canonical',
      'deny-reject',
      'allow',
      'fallback',
    ]))
  })
})

// ─── decide() returns same as decideDebug().decision ─────────────────

describe('decide', () => {
  it('returns same decision as decideDebug', () => {
    const input: DecideInput = { hostHeader: 'master.qleex.com', pathname: '/dashboard', search: '?tab=week' }
    const debugResult = decideDebug(input)
    const result = decide(input)
    expect(result).toEqual(debugResult.decision)
  })
})

// ─── Exports smoke ───────────────────────────────────────────────────

describe('exports', () => {
  it('HOST_POLICIES has 4 entries (incl. SUPPORT_POLICY for support.localhost dev)', () => {
    expect(HOST_POLICIES).toHaveLength(4)
  })

  it('RETURN_TO_POLICY has correct structure', () => {
    expect(RETURN_TO_POLICY.paramName).toBe('returnTo')
    expect(RETURN_TO_POLICY.maxLength).toBe(256)
    expect(Object.keys(RETURN_TO_POLICY.allowedPrefixes)).toEqual(['client', 'master', 'admin', 'support'])
  })

  it('FUTURE_HOSTS has support', () => {
    expect(FUTURE_HOSTS.support.hostname).toBe('support.qleex.com')
  })

  it('getHostOrigin returns correct origins', () => {
    expect(getHostOrigin('client')).toBe('https://qleex.com')
    expect(getHostOrigin('master')).toBe('https://master.qleex.com')
    expect(getHostOrigin('admin')).toBe('https://admin.qleex.com')
  })
})

// ─── Edge: x-host-context header ─────────────────────────────────────

describe('x-host-context header', () => {
  it('rewrite includes x-host-context', () => {
    const result = decide({ hostHeader: 'master.qleex.com', pathname: '/dashboard', search: '' })
    expect(result.kind).toBe('rewrite')
    if (result.kind === 'rewrite') {
      expect(result.headers).toEqual({ 'x-host-context': 'master' })
    }
  })

  it('fallback next on client includes x-host-context', () => {
    const result = decide({ hostHeader: 'qleex.com', pathname: '/masters', search: '' })
    expect(result.kind).toBe('next')
    if (result.kind === 'next') {
      expect(result.headers).toEqual({ 'x-host-context': 'client' })
    }
  })

  it('dev passthrough has no x-host-context', () => {
    const result = decide({ hostHeader: 'localhost:3000', pathname: '/masters', search: '' })
    expect(result.kind).toBe('next')
    if (result.kind === 'next') {
      expect(result.headers).toBeUndefined()
    }
  })
})

// ─── Master /auth edge case ──────────────────────────────────────────

describe('master /auth behavior', () => {
  it('/auth on master matches allow-list rule (Rule 9) and passes through as next', () => {
    // /auth is in the allow list for master → Rule 9 matches before fallback
    const result = decideDebug({ hostHeader: 'master.qleex.com', pathname: '/auth', search: '' })
    expect(result.ruleId).toBe('allow')
    expect(result.decision.kind).toBe('next')
  })
})

// ─── Root redirect preserves query string ────────────────────────────

describe('root redirect with query string', () => {
  it('master / with query → /dashboard?ref=bot', () => {
    const result = decideDebug({ hostHeader: 'master.qleex.com', pathname: '/', search: '?ref=bot' })
    expect(result.ruleId).toBe('root-redirect')
    expect(result.decision).toEqual({ kind: 'redirect', status: 302, location: '/dashboard?ref=bot' })
  })

  it('admin / with query → /dashboard?ref=bot', () => {
    const result = decideDebug({ hostHeader: 'admin.qleex.com', pathname: '/', search: '?ref=bot' })
    expect(result.ruleId).toBe('root-redirect')
    expect(result.decision).toEqual({ kind: 'redirect', status: 302, location: '/dashboard?ref=bot' })
  })
})

// ─── Trailing slash with query ───────────────────────────────────────

describe('trailing slash with query', () => {
  it('/dashboard/?tab=x → 308 /dashboard?tab=x', () => {
    const result = decideDebug({ hostHeader: 'qleex.com', pathname: '/dashboard/', search: '?tab=x' })
    expect(result.ruleId).toBe('trailing-slash')
    expect(result.decision).toEqual({ kind: 'redirect', status: 308, location: '/dashboard?tab=x' })
  })
})

// ─── Offline Settlement Mode — payment route gating ──────────────────

describe('isOfflineSettlementMode', () => {
  beforeEach(() => { vi.unstubAllEnvs() })
  it('returns false when flag explicitly "true"', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
    expect(isOfflineSettlementMode()).toBe(false)
  })
  it('returns true when flag is "false"', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
    expect(isOfflineSettlementMode()).toBe(true)
  })
  it('returns true when flag is unset (falsy default)', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', '')
    expect(isOfflineSettlementMode()).toBe(true)
  })
})

describe('isPaymentPath — host-scoped payment routes', () => {
  it.each([
    ['client', '/profile/cards', true],
    ['client', '/profile/cards/bind-return', true],
    ['client', '/profile/devices', true],
    ['client', '/profile/promo-codes', true],
    ['client', '/profile/gift-cards', true],
    ['client', '/bookings/payment-return', true],
    ['client', '/profile', false],
    // The referral page shows the invite link + honest "reward not spendable yet" copy —
    // it must stay reachable while payments are off, so it is deliberately NOT a payment path.
    ['client', '/profile/referrals', false],
    ['client', '/bookings', false],
    ['client', '/', false],
    ['client', '/dashboard', false], // fallback path, must never match
  ] as const)('client %s → %s', (ctx, path, expected) => {
    expect(isPaymentPath(ctx, path)).toBe(expected)
  })

  it.each([
    ['master', '/payouts', true],
    ['master', '/packages', true],
    ['master', '/master/payouts', true],
    ['master', '/master/payouts/abc-123', true],
    ['master', '/master/packages', true],
    ['master', '/dashboard', false],
    ['master', '/', false],
    ['master', '/master/dashboard', false],
  ] as const)('master %s → %s', (ctx, path, expected) => {
    expect(isPaymentPath(ctx, path)).toBe(expected)
  })

  it.each([
    ['admin', '/admin/payments', true],
    ['admin', '/admin/payouts', true],
    ['admin', '/admin/payouts/abc-123', true],
    ['admin', '/admin/analytics/revenue', true],
    // Short forms must also be gated (pre-decide gate sees the incoming path
    // before the rewrite to /admin/*).
    ['admin', '/payments', true],
    ['admin', '/payouts', true],
    ['admin', '/admin/analytics', false],
    ['admin', '/admin/users', false],
    ['admin', '/dashboard', false],
  ] as const)('admin %s → %s', (ctx, path, expected) => {
    expect(isPaymentPath(ctx, path)).toBe(expected)
  })

  it.each([
    ['support', '/support/payouts', true],
    ['support', '/support/payouts/abc', true],
    ['support', '/payouts', true],
    ['support', '/support/tickets', false],
    ['support', '/dashboard', false],
  ] as const)('support %s → %s', (ctx, path, expected) => {
    expect(isPaymentPath(ctx, path)).toBe(expected)
  })

  it('host-mismatched path — client payment path under master ctx → not matched', () => {
    expect(isPaymentPath('master', '/profile/cards')).toBe(false)
  })

  it('master payment path under client ctx → not matched (decideDebug deny-rule handles cross-host)', () => {
    expect(isPaymentPath('client', '/master/payouts')).toBe(false)
  })
})

describe('getPaymentFallback', () => {
  it.each([
    ['client', '/'],
    ['master', '/dashboard'],
    ['admin', '/dashboard'],
    ['support', '/dashboard'],
  ] as const)('%s → %s', (ctx, expected) => {
    expect(getPaymentFallback(ctx)).toBe(expected)
  })

  it('invariant — fallback path is NEVER itself in PAYMENT_ROUTES_BY_CONTEXT[ctx]', () => {
    (['client', 'master', 'admin', 'support'] as const).forEach(ctx => {
      const fallback = getPaymentFallback(ctx)
      const isInRoutes = PAYMENT_ROUTES_BY_CONTEXT[ctx].some(r =>
        r.type === 'exact' ? fallback === r.value : matchesPrefix(fallback, r.value),
      )
      expect(isInRoutes, `${ctx} fallback ${fallback} must not match payment routes`).toBe(false)
    })
  })
})

// ─── Unknown-host gate (2026-05-23 routing hardening) ───────────────

describe('unknown-host gate', () => {
  beforeEach(() => { vi.unstubAllEnvs() })

  describe('enforce mode', () => {
    beforeEach(() => { vi.stubEnv('UNKNOWN_HOST_MODE', 'enforce') })

    it.each([
      ['sdf.localhost'],
      ['asia.localhost'],
      ['xn--ttt.localhost'],
      ['xn--support-ngg.localhost'],
      [''],
      ['staging.internal:8080'],
      ['random-probe.qleex.test'],
    ])('rejects unknown host %s with 404', (host) => {
      const result = decideDebug({ hostHeader: host, pathname: '/', search: '' })
      expect(result.ruleId).toBe('unknown-host')
      expect(result.ctx).toBe('unknown')
      expect(result.decision.kind).toBe('reject')
      if (result.decision.kind === 'reject') {
        expect(result.decision.status).toBe(404)
        expect(result.decision.reason).toBe('unknown-host')
      }
    })

    it.each([
      ['localhost:3000'],
      ['127.0.0.1:3000'],
      ['qleex.com'],
      ['master.qleex.com'],
      ['admin.qleex.com'],
      ['master.localhost'],
      ['admin.localhost'],
      ['support.localhost'],
    ])('accepts known host %s', (host) => {
      const result = decideDebug({ hostHeader: host, pathname: '/', search: '' })
      expect(result.ruleId).not.toBe('unknown-host')
    })

    it('www-redirect runs BEFORE unknown-host (so www.qleex.com strips first)', () => {
      const result = decideDebug({ hostHeader: 'www.qleex.com', pathname: '/', search: '' })
      expect(result.ruleId).toBe('www-redirect')
    })

    it.each([
      ['/api/health'],
      ['/api/v1/anything'],
      ['/healthz'],
      ['/_next/static/x.js'],
      ['/.well-known/security.txt'],
      ['/robots.txt'],
      ['/sitemap.xml'],
      ['/favicon.ico'],
      ['/sw.js'],
      ['/apple-app-site-association'],
    ])('passthrough path %s bypasses unknown-host on unknown Host', (path) => {
      const result = decideDebug({ hostHeader: 'sdf.localhost', pathname: path, search: '' })
      expect(result.ruleId).toBe('passthrough-path')
      expect(result.decision.kind).toBe('next')
    })

    it('STAGING_HOSTS exact-match list accepts staging.qleex.com', () => {
      const result = decideDebug({ hostHeader: 'staging.qleex.com', pathname: '/', search: '' })
      expect(result.ruleId).not.toBe('unknown-host')
    })

    it('STAGING_HOSTS does NOT accept evil.staging.qleex.com (exact-match defence)', () => {
      const result = decideDebug({ hostHeader: 'evil.staging.qleex.com', pathname: '/', search: '' })
      expect(result.ruleId).toBe('unknown-host')
    })
  })

  describe('log-only mode (default)', () => {
    beforeEach(() => { vi.stubEnv('UNKNOWN_HOST_MODE', 'log-only') })

    it.each([
      ['sdf.localhost'],
      ['asia.localhost'],
      ['xn--ttt.localhost'],
      [''],
    ])('passes through %s with x-unknown-host-observed header', (host) => {
      const result = decideDebug({ hostHeader: host, pathname: '/', search: '' })
      expect(result.ruleId).toBe('unknown-host-observed')
      expect(result.ctx).toBe('unknown')
      expect(result.decision.kind).toBe('next')
      if (result.decision.kind === 'next') {
        expect(result.decision.headers).toEqual({ 'x-unknown-host-observed': '1' })
      }
    })

    it('returns next decision (not reject) so client app still renders', () => {
      // Regression: log-only must not break the served page. CSP downgrade
      // to 'dev' ctx happens in middleware (see middleware.ts ctxForHeaders).
      const result = decideDebug({ hostHeader: 'sdf.localhost', pathname: '/', search: '' })
      expect(result.decision.kind).toBe('next')
    })
  })

  describe('off mode', () => {
    beforeEach(() => { vi.stubEnv('UNKNOWN_HOST_MODE', 'off') })

    it('passes through unknown host with no observation tag (original behaviour)', () => {
      const result = decideDebug({ hostHeader: 'sdf.localhost', pathname: '/', search: '' })
      expect(result.ruleId).toBe('dev-passthrough')
    })
  })
})

// ─── RULE_IDS coverage source-of-truth check ─────────────────────────

describe('RULE_IDS export', () => {
  it('matches the actual set of ruleIds decideDebug can emit', async () => {
    const { RULE_IDS } = await import('../routes')
    const expected = new Set([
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
    ])
    expect(new Set(RULE_IDS)).toEqual(expected)
  })
})

// ─── HostContext exhaustiveness ──────────────────────────────────────

describe('HostContext exhaustiveness', () => {
  it('every union member listed (TS catches new additions)', () => {
    // Static record typed by HostContext — adding a new union member without
    // a key here makes TS fail at compile time. The runtime assertion is just
    // a smoke check on the keys.
    const ALL_CTX: Record<import('../routes').HostContext, true> = {
      client: true, master: true, admin: true,
      support: true, dev: true, unknown: true,
    }
    expect(Object.keys(ALL_CTX).sort()).toEqual(
      ['admin', 'client', 'dev', 'master', 'support', 'unknown'],
    )
  })
})

describe('sanitizeReturnTo — Offline Settlement Mode hardening', () => {
  beforeEach(() => { vi.unstubAllEnvs() })

  it('flag=off — /master/payouts dropped even when allowedPrefixes would permit it', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
    // master allowedPrefixes doesn't literally include /master/payouts so this would
    // already be rejected by allowedPrefixes check. Covered here for completeness —
    // ensures new Offline branch fires even if future allowedPrefixes expansion
    // admits more payment paths.
    expect(sanitizeReturnTo('/master/payouts', '/dashboard', 'master')).toBe('/dashboard')
  })

  it('flag=off — non-payment path still survives', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
    expect(sanitizeReturnTo('/dashboard', '/dashboard', 'master')).toBe('/dashboard')
    expect(sanitizeReturnTo('/bookings', '/', 'client')).toBe('/bookings')
  })

  it('flag=off — admin + /admin/payouts (not in allowedPrefixes.admin anyway) → fallback', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
    // allowedPrefixes.admin only has ['/dashboard'], so already rejected. The Offline
    // branch doesn't change behavior here but must not throw.
    expect(sanitizeReturnTo('/admin/payouts', '/dashboard', 'admin')).toBe('/dashboard')
  })
})

describe('getClientNavModel — state-aware client bottom-nav (audit #3)', () => {
  it('anonymous model is browse-first: exactly 4 public primary tabs, no login walls', () => {
    const anon = getClientNavModel(false)
    expect(anon.primary).toHaveLength(4)
    // THE core guarantee: an anon must never be dropped onto a login wall from
    // the primary bar — every primary tab is a public destination.
    expect(anon.primary.every((t) => t.requiresAuth === false)).toBe(true)
    expect(anon.primary.map((t) => t.href)).toEqual([
      '/masters',
      '/salons',
      '/categories',
      '/help-center',
    ])
  })

  it('anon «Ещё» overflow is public too — the sheet has no auth interception', () => {
    // BottomNav wires `onInterceptClick` onto the PRIMARY row only; the rows
    // inside the «Ещё» drawer navigate straight through. That is safe purely
    // because nothing gated is listed there. The moment a `requiresAuth: true`
    // tab lands in the overflow it becomes a silent auth-wall bypass, so pin the
    // invariant the comment in BottomNav.tsx relies on.
    const anon = getClientNavModel(false)
    // Guard against a vacuous `.every` if the overflow is ever emptied out.
    expect(anon.more.length).toBeGreaterThan(0)
    expect(anon.more.every((t) => t.requiresAuth === false)).toBe(true)
  })

  it('authenticated model surfaces the personal tabs', () => {
    const auth = getClientNavModel(true)
    expect(auth.primary).toHaveLength(4)
    expect(auth.primary.map((t) => t.href)).toEqual([
      '/masters',
      '/bookings',
      '/chats',
      '/favorites',
    ])
    // Notifications + profile fold into «Ещё» when signed in.
    expect(auth.more.map((t) => t.href)).toEqual(['/notifications', '/profile'])
  })

  it('does NOT link /reviews from either nav state (dark by product decision 2026-07-21)', () => {
    // The public review wall is built and the route still resolves (see ROUTE_MATRIX),
    // but it is deliberately unpromoted until review volume is sufficient. This pins the
    // decision so a future "the page exists, why isn't it in the nav?" fix is caught.
    for (const authed of [false, true]) {
      const model = getClientNavModel(authed)
      expect(model.primary.map((t) => t.href)).not.toContain('/reviews')
      expect(model.more.map((t) => t.href)).not.toContain('/reviews')
    }
  })

  it('the two auth states produce different primary bars', () => {
    const anon = getClientNavModel(false).primary.map((t) => t.href)
    const auth = getClientNavModel(true).primary.map((t) => t.href)
    expect(anon).not.toEqual(auth)
    // /masters is the shared anchor tab in both states.
    expect(anon).toContain('/masters')
    expect(auth).toContain('/masters')
  })
})

describe('getClientRootPaths', () => {
  it('includes every anon + authed nav destination (so the mobile header shows no stray back arrow)', () => {
    const roots = getClientRootPaths()
    // Anon primaries — the audit #3 regression: these were missing from the header's
    // hard-coded set, so logged-out visitors got a back arrow (and /salons a blank
    // centre) on their primary tabs. Deriving from the nav model fixes it at the source.
    // '/reviews' is NOT here: it is no longer a nav destination (dark 2026-07-21), and
    // getClientRootPaths is derived from the nav model, so it must not appear.
    for (const p of ['/masters', '/salons', '/categories', '/help-center', '/about']) {
      expect(roots.has(p)).toBe(true)
    }
    // Authed destinations stay roots too.
    for (const p of ['/bookings', '/chats', '/favorites', '/notifications', '/profile']) {
      expect(roots.has(p)).toBe(true)
    }
  })

  it('excludes titled sub-pages that are not nav destinations (they keep back + title)', () => {
    const roots = getClientRootPaths()
    for (const p of ['/legal', '/terms', '/privacy', '/cities', '/settings/privacy']) {
      expect(roots.has(p)).toBe(false)
    }
  })
})
