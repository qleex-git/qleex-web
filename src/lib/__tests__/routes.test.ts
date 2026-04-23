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
  type DecideInput,
} from '../routes'

// ─── Helpers ─────────────────────────────────────────────────────────

describe('stripPort', () => {
  it.each([
    ['master.qleex.com:443', 'master.qleex.com'],
    ['localhost:3000', 'localhost'],
    ['qleex.com', 'qleex.com'],
    ['QLEEX.COM', 'qleex.com'],
  ])('%s → %s', (input, expected) => {
    expect(stripPort(input)).toBe(expected)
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
  const rules = getPolicy('client').denyRules

  it('exact match', () => {
    expect(matchDenyRule(rules, '/dashboard')).not.toBeNull()
    expect(matchDenyRule(rules, '/dashboard')!.target).toBe('master')
  })

  it('prefix match', () => {
    expect(matchDenyRule(rules, '/admin')).not.toBeNull()
    expect(matchDenyRule(rules, '/admin')!.target).toBe('admin')
  })

  it('prefix + subpath', () => {
    expect(matchDenyRule(rules, '/admin/users')).not.toBeNull()
    expect(matchDenyRule(rules, '/admin/users')!.target).toBe('admin')
  })

  it('no match', () => {
    expect(matchDenyRule(rules, '/bookings')).toBeNull()
  })

  it('order matters — first wins', () => {
    // /admin matches prefix '/admin' (target: admin), comes before exact rules
    const rule = matchDenyRule(rules, '/admin')
    expect(rule!.target).toBe('admin')
  })

  it('/masters NOT matched by /master prefix', () => {
    // /master prefix deny exists, but /masters should NOT match it
    expect(matchDenyRule(rules, '/masters')).toBeNull()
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

  it('/master/bookings/123 → null (not in rewrites)', () => {
    expect(buildCanonicalPath(masterCanonical, '/master/bookings/123', masterRewrites)).toBeNull()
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

  it('no match', () => {
    expect(findRewrite(rewrites, '/unknown')).toBeNull()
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
})

// ─── Route matrix (tabular) ─────────────────────────────────────────

interface RouteCase {
  host: string
  path: string
  search?: string
  expected: {
    ruleId: string
    kind: 'next' | 'redirect' | 'rewrite'
    status?: number
    location?: string
    destination?: string
  }
}

const ROUTE_MATRIX: RouteCase[] = [
  // ── Client host ──────────────────────────────────────────────────
  // Allow (allow-list next)
  { host: 'qleex.com', path: '/', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/auth', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/masters', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/masters/123', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/bookings', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/profile', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'qleex.com', path: '/salons/5', expected: { ruleId: 'allow', kind: 'next' } },
  // Deny → master
  { host: 'qleex.com', path: '/dashboard', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/dashboard' } },
  { host: 'qleex.com', path: '/services', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/services' } },
  { host: 'qleex.com', path: '/schedule', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/schedule' } },
  { host: 'qleex.com', path: '/portfolio', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/portfolio' } },
  { host: 'qleex.com', path: '/subscription', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/subscription' } },
  { host: 'qleex.com', path: '/salon', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/salon' } },
  // Deny → master with strip
  { host: 'qleex.com', path: '/master/dashboard', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/dashboard' } },
  { host: 'qleex.com', path: '/master/services', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/services' } },
  // Deny → admin with strip
  { host: 'qleex.com', path: '/admin/dashboard', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://admin.qleex.com/dashboard' } },
  { host: 'qleex.com', path: '/admin/users', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://admin.qleex.com/users' } },

  // ── Master host ──────────────────────────────────────────────────
  // Rewrite: 8 short routes
  { host: 'master.qleex.com', path: '/dashboard', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/dashboard' } },
  { host: 'master.qleex.com', path: '/services', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/services' } },
  { host: 'master.qleex.com', path: '/schedule', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/schedule' } },
  { host: 'master.qleex.com', path: '/bookings', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/bookings' } },
  { host: 'master.qleex.com', path: '/portfolio', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/portfolio' } },
  { host: 'master.qleex.com', path: '/profile', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/profile' } },
  { host: 'master.qleex.com', path: '/subscription', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/subscription' } },
  { host: 'master.qleex.com', path: '/salon', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/salon' } },
  // Root redirect
  { host: 'master.qleex.com', path: '/', expected: { ruleId: 'root-redirect', kind: 'redirect', status: 302, location: '/dashboard' } },
  // Allow: /auth → allow next
  { host: 'master.qleex.com', path: '/auth', expected: { ruleId: 'allow', kind: 'next' } },
  // Canonical
  { host: 'master.qleex.com', path: '/master/dashboard', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/dashboard' } },
  { host: 'master.qleex.com', path: '/master/salon', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/salon' } },
  // Deny → client
  { host: 'master.qleex.com', path: '/masters', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://qleex.com/masters' } },
  { host: 'master.qleex.com', path: '/masters/123', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://qleex.com/masters/123' } },
  { host: 'master.qleex.com', path: '/salons/5', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://qleex.com/salons/5' } },
  // Deny → admin
  { host: 'master.qleex.com', path: '/admin/dashboard', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://admin.qleex.com/dashboard' } },
  // Fallback redirect
  { host: 'master.qleex.com', path: '/unknown', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },

  // ── Admin host ───────────────────────────────────────────────────
  // Rewrite
  { host: 'admin.qleex.com', path: '/dashboard', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/admin/dashboard' } },
  // Root redirect
  { host: 'admin.qleex.com', path: '/', expected: { ruleId: 'root-redirect', kind: 'redirect', status: 302, location: '/dashboard' } },
  // Allow: /auth → allow next
  { host: 'admin.qleex.com', path: '/auth', expected: { ruleId: 'allow', kind: 'next' } },
  // Canonical
  { host: 'admin.qleex.com', path: '/admin/dashboard', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/dashboard' } },
  // Deny → client
  { host: 'admin.qleex.com', path: '/masters', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://qleex.com/masters' } },
  { host: 'admin.qleex.com', path: '/bookings', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://qleex.com/bookings' } },
  { host: 'admin.qleex.com', path: '/profile', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://qleex.com/profile' } },
  // Deny → master
  { host: 'admin.qleex.com', path: '/master/dashboard', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/dashboard' } },
  { host: 'admin.qleex.com', path: '/services', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/services' } },
  { host: 'admin.qleex.com', path: '/schedule', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/schedule' } },
  // Fallback redirect
  { host: 'admin.qleex.com', path: '/random', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },

  // ── Dev ──────────────────────────────────────────────────────────
  { host: 'localhost:3000', path: '/dashboard', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: 'localhost:3000', path: '/master/dashboard', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: 'localhost:3000', path: '/admin/users', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: 'localhost:3000', path: '/masters', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: 'localhost:3000', path: '/', expected: { ruleId: 'dev-passthrough', kind: 'next' } },

  // ── www ──────────────────────────────────────────────────────────
  { host: 'www.qleex.com', path: '/masters', expected: { ruleId: 'www-redirect', kind: 'redirect', status: 308, location: 'https://qleex.com/masters' } },
  { host: 'www.qleex.com', path: '/', expected: { ruleId: 'www-redirect', kind: 'redirect', status: 308, location: 'https://qleex.com/' } },
  { host: 'www.master.qleex.com', path: '/dashboard', expected: { ruleId: 'dev-passthrough', kind: 'next' } },

  // ── Trailing slash ───────────────────────────────────────────────
  { host: 'qleex.com', path: '/dashboard/', expected: { ruleId: 'trailing-slash', kind: 'redirect', status: 308, location: '/dashboard' } },
  { host: 'master.qleex.com', path: '/dashboard/', expected: { ruleId: 'trailing-slash', kind: 'redirect', status: 308, location: '/dashboard' } },

  // ── Query string ─────────────────────────────────────────────────
  { host: 'master.qleex.com', path: '/master/dashboard', search: '?tab=week', expected: { ruleId: 'canonical', kind: 'redirect', status: 301, location: '/dashboard?tab=week' } },
  { host: 'qleex.com', path: '/dashboard', search: '?source=pwa', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/dashboard?source=pwa' } },
  { host: 'qleex.com', path: '/admin/users', search: '?x=1', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://admin.qleex.com/users?x=1' } },
  { host: 'qleex.com', path: '/admin', search: '?x=1', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://admin.qleex.com/?x=1' } },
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
  // /master → deny, /masters → allow — DIFFERENT!
  { host: 'qleex.com', path: '/master', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/' } },
  { host: 'qleex.com', path: '/masters', expected: { ruleId: 'allow', kind: 'next' } },
  // /admin → deny→admin, /admins → fallback (404)
  { host: 'qleex.com', path: '/admin', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://admin.qleex.com/' } },
  { host: 'qleex.com', path: '/admins', expected: { ruleId: 'fallback', kind: 'next' } },
  // master: /master/bookings/123 → canonical null → fallback redirect
  { host: 'master.qleex.com', path: '/master/bookings/123', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  // master: /masterclass → NOT matchesPrefix '/master' → deny? no → fallback
  { host: 'master.qleex.com', path: '/masterclass', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },
  // /salon → deny→master, /salons/5 → allow — DIFFERENT!
  { host: 'qleex.com', path: '/salon', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/salon' } },
  { host: 'qleex.com', path: '/salons/5', expected: { ruleId: 'allow', kind: 'next' } },

  // ── Canonical edge ──────────────────────────────────────────────
  // client /master/dashboard → deny (not canonical!) → redirect master.qleex.com/dashboard
  { host: 'qleex.com', path: '/master/dashboard', expected: { ruleId: 'deny', kind: 'redirect', status: 302, location: 'https://master.qleex.com/dashboard' } },
  // master /master/bookings/123 → canonical null → fallback
  { host: 'master.qleex.com', path: '/master/bookings/123', expected: { ruleId: 'fallback', kind: 'redirect', status: 302, location: '/dashboard' } },

  // ── Port strip ──────────────────────────────────────────────────
  { host: 'qleex.com:443', path: '/masters', expected: { ruleId: 'allow', kind: 'next' } },
  { host: 'master.qleex.com:3000', path: '/dashboard', expected: { ruleId: 'rewrite', kind: 'rewrite', destination: '/master/dashboard' } },

  // ── Unknown host ────────────────────────────────────────────────
  { host: 'staging.internal:8080', path: '/admin', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
  { host: '', path: '/', expected: { ruleId: 'dev-passthrough', kind: 'next' } },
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
    expect(hitRules).toEqual(new Set([
      'passthrough-path',
      'www-redirect',
      'dev-passthrough',
      'trailing-slash',
      'root-redirect',
      'rewrite',
      'canonical',
      'deny',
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
  it('HOST_POLICIES has 3 entries', () => {
    expect(HOST_POLICIES).toHaveLength(3)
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
    ['client', '/profile/promo-codes', true],
    ['client', '/profile/gift-cards', true],
    ['client', '/bookings/payment-return', true],
    ['client', '/profile', false],
    ['client', '/bookings', false],
    ['client', '/', false],
    ['client', '/dashboard', false], // fallback path, must never match
  ] as const)('client %s → %s', (ctx, path, expected) => {
    expect(isPaymentPath(ctx, path)).toBe(expected)
  })

  it.each([
    ['master', '/subscription', true],
    ['master', '/payouts', true],
    ['master', '/packages', true],
    ['master', '/master/subscription', true],
    ['master', '/master/subscription/plans', true], // prefix match
    ['master', '/master/payouts', true],
    ['master', '/master/payouts/abc-123', true],
    ['master', '/master/packages', true],
    ['master', '/subscriptions', false], // extra s — not matching 'exact /subscription'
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
    ['admin', '/admin/analytics/subscriptions', true],
    ['admin', '/admin/analytics', false],
    ['admin', '/admin/users', false],
    ['admin', '/dashboard', false],
  ] as const)('admin %s → %s', (ctx, path, expected) => {
    expect(isPaymentPath(ctx, path)).toBe(expected)
  })

  it.each([
    ['support', '/support/payouts', true],
    ['support', '/support/payouts/abc', true],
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

describe('sanitizeReturnTo — Offline Settlement Mode hardening', () => {
  beforeEach(() => { vi.unstubAllEnvs() })

  it('flag=on — /subscription allowed for master ctx (legacy behavior)', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
    expect(sanitizeReturnTo('/subscription', '/dashboard', 'master')).toBe('/subscription')
  })

  it('flag=off — /subscription dropped to fallback for master ctx', () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
    expect(sanitizeReturnTo('/subscription', '/dashboard', 'master')).toBe('/dashboard')
  })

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
