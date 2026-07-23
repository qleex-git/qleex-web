import { describe, it, expect, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
import { middleware, applyDecision } from '../middleware'
import type { Decision } from '@/lib/routes'

// ─── Helpers ─────────────────────────────────────────────────────────

function createRequest(pathWithSearch: string, host: string): NextRequest {
  const url = new URL(pathWithSearch, `https://${host}`)
  return new NextRequest(url, { headers: new Headers({ host }) })
}

function expectRedirect(res: NextResponse, status: number, locationContains: string) {
  expect(res.status).toBe(status)
  const location = res.headers.get('location')
  expect(location).not.toBeNull()
  expect(location).toContain(locationContains)
}

function expectReject(res: NextResponse) {
  // Branded cross-context / unknown-host 404 — a real HTML body, NOT a redirect.
  expect(res.status).toBe(404)
  expect(res.headers.get('location')).toBeNull()
  expect(res.headers.get('x-middleware-rewrite')).toBeNull()
}

function expectRewrite(res: NextResponse, destinationContains: string) {
  const rewrite = res.headers.get('x-middleware-rewrite')
  expect(rewrite).not.toBeNull()
  expect(rewrite).toContain(destinationContains)
  expect(res.headers.get('location')).toBeNull()
}

function expectNext(res: NextResponse) {
  expect(res.headers.get('location')).toBeNull()
  expect(res.headers.get('x-middleware-rewrite')).toBeNull()
}

// ─── applyDecision unit ──────────────────────────────────────────────

describe('applyDecision', () => {
  const baseRequest = createRequest('/test', 'qleex.com')

  it('redirect absolute URL → location exact match', async () => {
    const decision: Decision = {
      kind: 'redirect',
      status: 302,
      location: 'https://master.qleex.com/dashboard?source=pwa',
    }
    const res = applyDecision(decision, baseRequest)
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('https://master.qleex.com/dashboard?source=pwa')
  })

  it('redirect relative /path?search → correct pathname+search', async () => {
    const decision: Decision = {
      kind: 'redirect',
      status: 301,
      location: '/dashboard?tab=week',
    }
    const res = applyDecision(decision, baseRequest)
    expect(res.status).toBe(301)
    const loc = res.headers.get('location')!
    expect(loc).toContain('/dashboard')
    expect(loc).toContain('tab=week')
    expect(loc).not.toContain('/test')
  })

  it('rewrite relative /path?search → correct x-middleware-rewrite', async () => {
    const decision: Decision = {
      kind: 'rewrite',
      destination: '/master/dashboard?tab=stats',
      headers: { 'x-host-context': 'master' },
    }
    const res = applyDecision(decision, baseRequest)
    const rewrite = res.headers.get('x-middleware-rewrite')!
    expect(rewrite).toContain('/master/dashboard')
    expect(rewrite).toContain('tab=stats')
    expect(res.headers.get('x-host-context')).toBe('master')
  })
})

// ─── Middleware integration ──────────────────────────────────────────

describe('middleware integration', () => {
  // Dev passthrough
  it('dev: localhost + /dashboard → next, no x-host-context', async () => {
    const res = await middleware(createRequest('/dashboard', 'localhost:3000'))
    expectNext(res)
    expect(res.headers.get('x-host-context')).toBeNull()
  })

  it('dev: localhost + /master/dashboard → next', async () => {
    const res = await middleware(createRequest('/master/dashboard', 'localhost:3000'))
    expectNext(res)
  })

  // Rewrite + headers
  it('master: /dashboard → rewrite /master/dashboard, x-host-context=master', async () => {
    const res = await middleware(createRequest('/dashboard', 'master.qleex.com'))
    expectRewrite(res, '/master/dashboard')
    expect(res.headers.get('x-host-context')).toBe('master')
  })

  it('master: /dashboard?tab=stats → rewrite /master/dashboard?tab=stats', async () => {
    const res = await middleware(createRequest('/dashboard?tab=stats', 'master.qleex.com'))
    expectRewrite(res, '/master/dashboard')
    const rewrite = res.headers.get('x-middleware-rewrite')!
    expect(rewrite).toContain('tab=stats')
  })

  // www redirect
  it('www.qleex.com/masters → 308 https://qleex.com/masters', async () => {
    const res = await middleware(createRequest('/masters', 'www.qleex.com'))
    expectRedirect(res, 308, 'qleex.com/masters')
    const loc = res.headers.get('location')!
    expect(loc).not.toContain('www.')
  })

  it('www.qleex.com/masters?city=ekb → 308, query preserved', async () => {
    const res = await middleware(createRequest('/masters?city=ekb', 'www.qleex.com'))
    expectRedirect(res, 308, 'qleex.com/masters')
    expect(res.headers.get('location')).toContain('city=ekb')
  })

  // Trailing slash
  it('client: /dashboard/ → 308 /dashboard', async () => {
    const res = await middleware(createRequest('/dashboard/', 'qleex.com'))
    expectRedirect(res, 308, '/dashboard')
    expect(res.headers.get('location')).not.toContain('/dashboard/')
  })

  it('client: /dashboard/?tab=x → 308 /dashboard?tab=x', async () => {
    const res = await middleware(createRequest('/dashboard/?tab=x', 'qleex.com'))
    expectRedirect(res, 308, '/dashboard')
    expect(res.headers.get('location')).toContain('tab=x')
  })

  // Root redirect
  it('master: / → 302 /dashboard', async () => {
    const res = await middleware(createRequest('/', 'master.qleex.com'))
    expectRedirect(res, 302, '/dashboard')
  })

  it('master: /?ref=bot → 302 /dashboard?ref=bot', async () => {
    const res = await middleware(createRequest('/?ref=bot', 'master.qleex.com'))
    expectRedirect(res, 302, '/dashboard')
    expect(res.headers.get('location')).toContain('ref=bot')
  })

  // Canonical
  it('master: /master/dashboard → 301 /dashboard', async () => {
    const res = await middleware(createRequest('/master/dashboard', 'master.qleex.com'))
    expectRedirect(res, 301, '/dashboard')
  })

  // Cross-domain deny → now strict 404 (no cross-host redirect, no leak)
  it('client: /dashboard → 404 (master path does not redirect)', async () => {
    const res = await middleware(createRequest('/dashboard', 'qleex.com'))
    expectReject(res)
  })

  it('client: /admin/users → 404 (admin path does not redirect)', async () => {
    const res = await middleware(createRequest('/admin/users', 'qleex.com'))
    expectReject(res)
  })

  it('client: /portfolio → 404 (was a redirect to master)', async () => {
    const res = await middleware(createRequest('/portfolio', 'qleex.com'))
    expectReject(res)
  })

  // The Offline-Settlement gate must catch the SHORT payment paths pre-decide,
  // BEFORE the new /payments rewrite, so adding the short rewrite can't expose
  // the payment pages while offline. When payments ARE enabled, the rewrite
  // serves the page.
  it('admin: /payments → 302 /dashboard while OFFLINE (gate beats the rewrite)', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', '')
    const res = await middleware(createRequest('/payments', 'admin.qleex.com'))
    expectRedirect(res, 302, '/dashboard')
    expect(res.headers.get('x-middleware-rewrite')).toBeNull()
    vi.unstubAllEnvs()
  })

  it('admin: /payouts → 302 /dashboard while OFFLINE', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', '')
    const res = await middleware(createRequest('/payouts', 'admin.qleex.com'))
    expectRedirect(res, 302, '/dashboard')
    vi.unstubAllEnvs()
  })

  it('support: /payouts → 302 /dashboard while OFFLINE', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', '')
    const res = await middleware(createRequest('/payouts', 'support.qleex.com'))
    expectRedirect(res, 302, '/dashboard')
    vi.unstubAllEnvs()
  })

  it('admin: /payments → rewrite /admin/payments when payments ENABLED', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
    const res = await middleware(createRequest('/payments', 'admin.qleex.com'))
    expectRewrite(res, '/admin/payments')
    vi.unstubAllEnvs()
  })

  // Admin owns /bookings → serve admin's own page, NEVER leak to the
  // client/master host (this was the critical cross-context-leak bug).
  it('admin: /bookings → rewrite /admin/bookings (no leak to client)', async () => {
    const res = await middleware(createRequest('/bookings', 'admin.qleex.com'))
    expectRewrite(res, '/admin/bookings')
  })

  // /portfolio tab was folded into /users/[id] — the short path no longer rewrites;
  // it falls through to the /dashboard fallback (never leaks to master).
  it('admin: /portfolio → 302 /dashboard (tab removed, no leak to master)', async () => {
    const res = await middleware(createRequest('/portfolio', 'admin.qleex.com'))
    expectRedirect(res, 302, '/dashboard')
  })

  // Fallback
  it('client: /masters → next, x-host-context=client', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expectNext(res)
    expect(res.headers.get('x-host-context')).toBe('client')
  })

  it('master: /unknown → 302 /dashboard', async () => {
    const res = await middleware(createRequest('/unknown', 'master.qleex.com'))
    expectRedirect(res, 302, '/dashboard')
  })

  // Passthrough safety net
  it('client: /_next/static/chunk.js → next, no x-host-context', async () => {
    const res = await middleware(createRequest('/_next/static/chunk.js', 'qleex.com'))
    expectNext(res)
    expect(res.headers.get('x-host-context')).toBeNull()
  })

  // Guard: the CSP connect-src must allow BOTH Object Storage addressing styles, or
  // presigned-PUT uploads are silently blocked by CSP (the prod "Failed to fetch" bug).
  it('CSP connect-src allows both path-style and virtual-hosted Object Storage', async () => {
    const res = await middleware(createRequest('/portfolio', 'master.qleex.com'))
    const csp =
      res.headers.get('content-security-policy') ??
      res.headers.get('content-security-policy-report-only') ??
      ''
    expect(csp).toContain('https://storage.yandexcloud.net')
    expect(csp).toContain('https://*.storage.yandexcloud.net')
  })
})

// ─── Debug headers ───────────────────────────────────────────────────

describe('debug headers (non-production)', () => {
  it('next response has x-route-rule and x-route-kind', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expect(res.headers.get('x-route-rule')).toBe('allow')
    expect(res.headers.get('x-route-kind')).toBe('next')
  })

  it('redirect response also has debug headers', async () => {
    // master root → 302 /dashboard (root-redirect) is a genuine redirect path.
    const res = await middleware(createRequest('/', 'master.qleex.com'))
    expect(res.headers.get('x-route-rule')).toBe('root-redirect')
    expect(res.headers.get('x-route-kind')).toBe('redirect')
  })

  it('reject (cross-context 404) response also has debug headers', async () => {
    const res = await middleware(createRequest('/dashboard', 'qleex.com'))
    expect(res.headers.get('x-route-rule')).toBe('deny-reject')
    expect(res.headers.get('x-route-kind')).toBe('reject')
  })

  it('rewrite response has debug headers', async () => {
    const res = await middleware(createRequest('/dashboard', 'master.qleex.com'))
    expect(res.headers.get('x-route-rule')).toBe('rewrite')
    expect(res.headers.get('x-route-kind')).toBe('rewrite')
  })
})

// ─── SEO headers ────────────────────────────────────────────────────

describe('X-Robots-Tag', () => {
  it('master host: sets X-Robots-Tag noindex on page', async () => {
    const res = await middleware(createRequest('/dashboard', 'master.qleex.com'))
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive, nosnippet')
  })

  it('admin host: sets X-Robots-Tag noindex on page', async () => {
    const res = await middleware(createRequest('/dashboard', 'admin.qleex.com'))
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive, nosnippet')
  })

  it('master host root: sets X-Robots-Tag on root redirect', async () => {
    const res = await middleware(createRequest('/', 'master.qleex.com'))
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow, noarchive, nosnippet')
  })

  it('client host: no X-Robots-Tag', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expect(res.headers.get('X-Robots-Tag')).toBeNull()
  })

  it('dev host: no X-Robots-Tag', async () => {
    const res = await middleware(createRequest('/dashboard', 'localhost:3000'))
    expect(res.headers.get('X-Robots-Tag')).toBeNull()
  })
})

// ─── Security headers ──────────────────────────────────────────────

describe('Security headers', () => {
  // CSP per host
  it('client: CSP frame-ancestors includes telegram', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    expect(csp).toContain("frame-ancestors 'self' https://web.telegram.org")
  })

  it('master: CSP frame-ancestors none', async () => {
    const res = await middleware(createRequest('/dashboard', 'master.qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    expect(csp).toContain("frame-ancestors 'none'")
  })

  it('admin: CSP frame-ancestors none', async () => {
    const res = await middleware(createRequest('/dashboard', 'admin.qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    expect(csp).toContain("frame-ancestors 'none'")
  })

  // COOP
  it('client: COOP same-origin-allow-popups', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expect(res.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin-allow-popups')
  })

  it('master: COOP same-origin', async () => {
    const res = await middleware(createRequest('/dashboard', 'master.qleex.com'))
    expect(res.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin')
  })

  // Permissions-Policy. Nothing asserted these before, which is how a header
  // that silently killed a shipped feature went unnoticed: the master's
  // studio-address picker calls getCurrentPosition, and `geolocation=()` made
  // the browser reject it with PERMISSION_DENIED and no dialog — indistinguishable
  // in the UI from the user having blocked it themselves.
  it('client: geolocation allowed for self', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expect(res.headers.get('Permissions-Policy')).toContain('geolocation=(self)')
  })

  it('master: geolocation allowed for self (address picker needs it)', async () => {
    const res = await middleware(createRequest('/profile', 'master.qleex.com'))
    expect(res.headers.get('Permissions-Policy')).toContain('geolocation=(self)')
  })

  // admin + support deny it, and neither renders a geolocation control — the
  // header and the UI have to agree, or the console prompts an operator for a
  // permission it will then refuse.
  it('admin: geolocation stays denied — the picker hides its geolocate control', async () => {
    const res = await middleware(createRequest('/dashboard', 'admin.qleex.com'))
    expect(res.headers.get('Permissions-Policy')).toContain('geolocation=()')
    expect(res.headers.get('Permissions-Policy')).not.toContain('geolocation=(self)')
  })

  it('support: geolocation stays denied — no geolocation UI there', async () => {
    const res = await middleware(createRequest('/tickets', 'support.qleex.com'))
    expect(res.headers.get('Permissions-Policy')).toContain('geolocation=()')
  })

  it('camera and microphone stay denied everywhere', async () => {
    for (const host of ['qleex.com', 'master.qleex.com', 'admin.qleex.com', 'support.qleex.com']) {
      const res = await middleware(createRequest('/', host))
      const policy = res.headers.get('Permissions-Policy')!
      expect(policy, host).toContain('camera=()')
      expect(policy, host).toContain('microphone=()')
    }
  })

  it('unknown host reject path: every feature denied', async () => {
    // The branch an attacker probing an unmapped host actually reaches. It was
    // the one context with no header assertion at all.
    const res = await middleware(createRequest('/x', 'nonexistent.qleex.com'))
    expect(res.headers.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=()')
  })

  // EXACT string, not toContain. Permissions-Policy is an RFC 8941 structured
  // field, and a malformed member invalidates the WHOLE header value rather than
  // just itself — so writing `geolocation=self` (a bare token; the allowlist must
  // be a parenthesised inner list) would silently drop the camera and microphone
  // denials too. A substring assertion cannot see that; pinning the full value
  // for one context can.
  it('client: full Permissions-Policy value is exactly the intended one', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expect(res.headers.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=(self)')
  })

  // X-Frame-Options
  it('master: X-Frame-Options DENY', async () => {
    const res = await middleware(createRequest('/dashboard', 'master.qleex.com'))
    expect(res.headers.get('X-Frame-Options')).toBe('DENY')
  })

  it('client: X-Frame-Options SAMEORIGIN (allows TMA embedding)', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
  })

  // COEP + CORP (admin)
  it('admin: COEP require-corp + CORP same-site', async () => {
    const res = await middleware(createRequest('/dashboard', 'admin.qleex.com'))
    expect(res.headers.get('Cross-Origin-Embedder-Policy')).toBe('require-corp')
    expect(res.headers.get('Cross-Origin-Resource-Policy')).toBe('same-site')
  })

  // Referrer-Policy
  it('admin: Referrer-Policy no-referrer', async () => {
    const res = await middleware(createRequest('/dashboard', 'admin.qleex.com'))
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer')
  })

  // Common
  it('all hosts: X-Content-Type-Options nosniff', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })

  // Nonce
  it('non-dev: generates valid base64 nonce (24 chars)', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    const m = csp.match(/'nonce-([^']+)'/)
    expect(m).not.toBeNull()
    const nonce = m![1]
    expect(nonce).toHaveLength(24)
    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==/)
  })

  it('non-dev: nonce is unique per request', async () => {
    const res1 = await middleware(createRequest('/masters', 'qleex.com'))
    const res2 = await middleware(createRequest('/masters', 'qleex.com'))
    const csp1 = res1.headers.get('Content-Security-Policy')!
    const csp2 = res2.headers.get('Content-Security-Policy')!
    const nonce1 = csp1.match(/'nonce-([^']+)'/)?.[1]
    const nonce2 = csp2.match(/'nonce-([^']+)'/)?.[1]
    expect(nonce1).not.toEqual(nonce2)
  })

  it('non-dev: script-src contains nonce-<base64>', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    expect(csp).toMatch(/'nonce-[A-Za-z0-9+/]{22}=='/)
  })

  it('non-dev: script-src does not contain unsafe-inline', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    const scriptSrcPart = csp.split(';').find(d => d.trim().startsWith('script-src'))!
    expect(scriptSrcPart).not.toContain('unsafe-inline')
  })

  it('non-dev: script-src contains strict-dynamic', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    expect(csp).toContain("'strict-dynamic'")
  })

  it('non-dev: script-src includes googletagmanager.com', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    expect(csp).toContain('https://www.googletagmanager.com')
  })

  it('non-dev: connect-src includes google-analytics.com', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    const csp = res.headers.get('Content-Security-Policy')!
    expect(csp).toContain('https://www.google-analytics.com')
    expect(csp).toContain('https://analytics.google.com')
    expect(csp).toContain('https://region1.google-analytics.com')
  })

  // Header forwarding (nonce is not set in dev, but NODE_ENV=test → nonce is generated)
  it('next decision: x-qleex-nonce is forwarded as request header', async () => {
    const decision: Decision = { kind: 'next' }
    const req = createRequest('/masters', 'qleex.com')
    const res = applyDecision(decision, req, 'testnonce1234567890==')
    expect(res.headers.get('x-middleware-request-x-qleex-nonce')).toBe('testnonce1234567890==')
  })

  it('redirect decision: x-qleex-nonce is NOT forwarded', async () => {
    const decision: Decision = { kind: 'redirect', status: 302, location: '/other' }
    const req = createRequest('/masters', 'qleex.com')
    const res = applyDecision(decision, req, 'testnonce1234567890==')
    expect(res.headers.get('x-middleware-request-x-qleex-nonce')).toBeNull()
  })

  // CSP mode: enforce in non-development, report-only in development
  it('non-dev (test env): uses Content-Security-Policy (enforce)', async () => {
    const res = await middleware(createRequest('/masters', 'qleex.com'))
    expect(res.headers.get('Content-Security-Policy')).not.toBeNull()
    // F12 — Report-Only is now ALSO emitted in production carrying the narrow
    // img-src allowlist (observe-first deploy; soaks for 1 week before the
    // operator flips the enforcing path to the narrow set). Enforcing CSP
    // keeps the permissive `img-src ... https:` until then. Both headers
    // present is the correct post-fix state.
    const reportOnly = res.headers.get('Content-Security-Policy-Report-Only')
    expect(reportOnly).not.toBeNull()
    expect(reportOnly).toContain('img-src')
    // The narrow allowlist on Report-Only does NOT contain bare `https:`
    // wildcard (followed by space or end-of-directive). `https://host`
    // entries with the `//host` suffix are allowed.
    const imgSrcMatch = reportOnly!.match(/img-src ([^;]*)/)
    expect(imgSrcMatch).not.toBeNull()
    expect(imgSrcMatch![1]).not.toMatch(/(^|\s)https:(\s|$)/)
  })

  it('development on localhost: uses Content-Security-Policy-Report-Only', async () => {
    const orig = process.env.NODE_ENV
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'development'
    try {
      // Permissive CSP requires NODE_ENV !== 'production' AND a dev-style host.
      // qleex.com (prod-like host) gets the enforced policy even with NODE_ENV=development.
      const res = await middleware(createRequest('/masters', 'localhost:3000'))
      expect(res.headers.get('Content-Security-Policy-Report-Only')).not.toBeNull()
      expect(res.headers.get('Content-Security-Policy')).toBeNull()
    } finally {
      ;(process.env as Record<string, string | undefined>).NODE_ENV = orig
    }
  })

  it('S-FE-MED-1: NODE_ENV=development on prod-like host still enforces CSP', async () => {
    const orig = process.env.NODE_ENV
    ;(process.env as Record<string, string | undefined>).NODE_ENV = 'development'
    try {
      const res = await middleware(createRequest('/masters', 'qleex.com'))
      // Mis-deployed staging with NODE_ENV=development must NOT silently drop enforcement.
      expect(res.headers.get('Content-Security-Policy')).not.toBeNull()
      // F12 — same dual-header expectation as the non-dev case above. The
      // narrow Report-Only mirror is decided by `isPermissiveCspContext(host)`
      // (prod-like host) not by NODE_ENV, so it ships regardless of the
      // mis-deployed env var.
      expect(res.headers.get('Content-Security-Policy-Report-Only')).not.toBeNull()
    } finally {
      ;(process.env as Record<string, string | undefined>).NODE_ENV = orig
    }
  })
})
