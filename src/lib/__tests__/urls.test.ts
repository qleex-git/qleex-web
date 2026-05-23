import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  joinOrigin,
  toClient,
  toMaster,
  toAdmin,
  getClientOrigin,
  getMasterOrigin,
  getAdminOrigin,
  getClientHost,
  getMasterHost,
  getAdminHost,
  getOriginForContext,
  resolveHostContextFromEnv,
  getHostContext,
  getCurrentHostContext,
  isMasterHost,
  getLinkKind,
  getAuthUrl,
  buildCrossDomainHref,
  isSupportHost,
  isStagingHost,
  toCtxPath,
  getPostLogoutHref,
  DEV_INTERNAL_PREFIXES,
} from '../urls'

// Global cleanup: env stubs leak across describes without this
afterEach(() => {
  vi.unstubAllEnvs()
})

// ─── joinOrigin ──────────────────────────────────────────────────────

describe('joinOrigin', () => {
  it('normal: origin + /path', () => {
    expect(joinOrigin('https://qleex.com', '/masters')).toBe('https://qleex.com/masters')
  })

  it('trailing slash origin stripped', () => {
    expect(joinOrigin('https://qleex.com/', '/masters')).toBe('https://qleex.com/masters')
  })

  it('no leading slash path → adds /', () => {
    expect(joinOrigin('https://qleex.com', 'masters')).toBe('https://qleex.com/masters')
  })

  it('preserves query string', () => {
    expect(joinOrigin('https://qleex.com', '/masters?city=ekb')).toBe('https://qleex.com/masters?city=ekb')
  })

  it('preserves hash', () => {
    expect(joinOrigin('https://qleex.com', '/masters#reviews')).toBe('https://qleex.com/masters#reviews')
  })

  it('empty path → origin/', () => {
    expect(joinOrigin('https://qleex.com', '')).toBe('https://qleex.com/')
  })

  it('query-only path → origin/?x=1', () => {
    expect(joinOrigin('https://qleex.com', '?x=1')).toBe('https://qleex.com/?x=1')
  })

  it('hash-only path → origin/#section', () => {
    expect(joinOrigin('https://qleex.com', '#section')).toBe('https://qleex.com/#section')
  })

  it('throws on absolute URL path', () => {
    expect(() => joinOrigin('https://qleex.com', 'https://evil.com')).toThrow()
  })

  it('throws on protocol-relative path', () => {
    expect(() => joinOrigin('https://qleex.com', '//evil.com')).toThrow()
  })

  it('throws on CRLF in path (\\r)', () => {
    expect(() => joinOrigin('https://qleex.com', '/path\r')).toThrow()
  })

  it('throws on CRLF in path (\\n)', () => {
    expect(() => joinOrigin('https://qleex.com', '/path\n')).toThrow()
  })
})

// ─── URL builders — dev defaults ─────────────────────────────────────

describe('URL builders — dev defaults', () => {
  it('toClient', () => {
    expect(toClient('/masters')).toBe('http://localhost:3000/masters')
  })

  it('toMaster', () => {
    expect(toMaster('/dashboard')).toBe('http://localhost:3000/dashboard')
  })

  it('toAdmin', () => {
    expect(toAdmin('/dashboard')).toBe('http://localhost:3000/dashboard')
  })

  it('getClientOrigin', () => {
    expect(getClientOrigin()).toBe('http://localhost:3000')
  })

  it('getMasterOrigin', () => {
    expect(getMasterOrigin()).toBe('http://localhost:3000')
  })

  it('getAdminOrigin', () => {
    expect(getAdminOrigin()).toBe('http://localhost:3000')
  })
})

// ─── URL builders — with env vars ────────────────────────────────────

describe('URL builders — with env vars', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
  })

  it('NEXT_PUBLIC_MASTER_URL → toMaster uses it', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_URL', 'https://master.qleex.com')
    expect(toMaster('/dashboard')).toBe('https://master.qleex.com/dashboard')
  })

  it('NEXT_PUBLIC_CLIENT_URL → getClientOrigin uses it', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_URL', 'https://qleex.com')
    expect(getClientOrigin()).toBe('https://qleex.com')
  })

  it('NEXT_PUBLIC_ADMIN_URL with trailing slash → stripped', () => {
    vi.stubEnv('NEXT_PUBLIC_ADMIN_URL', 'https://admin.qleex.com/')
    expect(toAdmin('/dashboard')).toBe('https://admin.qleex.com/dashboard')
  })
})

// ─── resolveHostContextFromEnv ───────────────────────────────────────

describe('resolveHostContextFromEnv', () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
  })

  it('localhost → client (all defaults are localhost, client matched first)', () => {
    expect(resolveHostContextFromEnv('localhost')).toBe('client')
  })

  it('localhost:3000 → client (port stripped, same as above)', () => {
    expect(resolveHostContextFromEnv('localhost:3000')).toBe('client')
  })

  it('master host matches', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_HOST', 'master.qleex.com')
    expect(resolveHostContextFromEnv('master.qleex.com')).toBe('master')
  })

  it('master host with port → matches (port stripped)', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_HOST', 'master.qleex.com')
    expect(resolveHostContextFromEnv('master.qleex.com:443')).toBe('master')
  })

  it('only master set → other hosts are dev', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_HOST', 'master.qleex.com')
    expect(resolveHostContextFromEnv('qleex.com')).toBe('dev')
  })

  it('all hosts set → client', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_HOST', 'qleex.com')
    vi.stubEnv('NEXT_PUBLIC_MASTER_HOST', 'master.qleex.com')
    vi.stubEnv('NEXT_PUBLIC_ADMIN_HOST', 'admin.qleex.com')
    expect(resolveHostContextFromEnv('qleex.com')).toBe('client')
  })

  it('all hosts set → admin', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_HOST', 'qleex.com')
    vi.stubEnv('NEXT_PUBLIC_MASTER_HOST', 'master.qleex.com')
    vi.stubEnv('NEXT_PUBLIC_ADMIN_HOST', 'admin.qleex.com')
    expect(resolveHostContextFromEnv('admin.qleex.com')).toBe('admin')
  })

  it('unknown host → dev', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_HOST', 'qleex.com')
    expect(resolveHostContextFromEnv('unknown.host')).toBe('dev')
  })

  it('www.qleex.com → client (www stripped)', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_HOST', 'qleex.com')
    expect(resolveHostContextFromEnv('www.qleex.com')).toBe('client')
  })

  it('www.master.qleex.com → master (www stripped)', () => {
    vi.stubEnv('NEXT_PUBLIC_MASTER_HOST', 'master.qleex.com')
    expect(resolveHostContextFromEnv('www.master.qleex.com')).toBe('master')
  })

  // 2026-05-23: server-side `resolveHostContext` now returns 'support' for
  // support.localhost. The client-side helper here must agree, otherwise
  // hydration mismatches kick in on components branching on ctx.
  it('support.localhost → support (dev convenience fallback)', () => {
    // No env stubs → all *_HOST default to 'localhost'. Helper should still
    // recognise the canonical support.localhost dev hostname.
    expect(resolveHostContextFromEnv('support.localhost')).toBe('support')
  })

  it('master.localhost → master (dev convenience fallback)', () => {
    expect(resolveHostContextFromEnv('master.localhost')).toBe('master')
  })

  it('admin.localhost → admin (dev convenience fallback)', () => {
    expect(resolveHostContextFromEnv('admin.localhost')).toBe('admin')
  })

  it('support.qleex.com → support when NEXT_PUBLIC_SUPPORT_HOST set', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPPORT_HOST', 'support.qleex.com')
    expect(resolveHostContextFromEnv('support.qleex.com')).toBe('support')
  })
})

// ─── getHostContext SSR ──────────────────────────────────────────────

describe('getHostContext SSR', () => {
  it('valid header: master', () => {
    const headers = new Headers({ 'x-host-context': 'master', host: 'whatever' })
    expect(getHostContext(headers)).toBe('master')
  })

  it('valid header: client', () => {
    const headers = new Headers({ 'x-host-context': 'client' })
    expect(getHostContext(headers)).toBe('client')
  })

  it('invalid header → fallback to resolveHostContext(host)', () => {
    const headers = new Headers({ 'x-host-context': 'nonsense', host: 'master.qleex.com' })
    expect(getHostContext(headers)).toBe('master')
  })

  it('no header + known host → resolveHostContext fallback', () => {
    const headers = new Headers({ host: 'qleex.com' })
    expect(getHostContext(headers)).toBe('client')
  })

  it('no header + no host → dev', () => {
    const headers = new Headers()
    expect(getHostContext(headers)).toBe('dev')
  })
})

// ─── getLinkKind ─────────────────────────────────────────────────────

describe('getLinkKind', () => {
  it('/masters → internal', () => {
    expect(getLinkKind('/masters')).toBe('internal')
  })

  it('/dashboard?tab=x → internal', () => {
    expect(getLinkKind('/dashboard?tab=x')).toBe('internal')
  })

  it('#section → internal', () => {
    expect(getLinkKind('#section')).toBe('internal')
  })

  it('https://master.qleex.com/dashboard → external', () => {
    expect(getLinkKind('https://master.qleex.com/dashboard')).toBe('external')
  })

  it('//evil.com → external', () => {
    expect(getLinkKind('//evil.com')).toBe('external')
  })

  it('javascript:alert(1) → external', () => {
    expect(getLinkKind('javascript:alert(1)')).toBe('external')
  })

  it('mailto:user@qleex.com → external', () => {
    expect(getLinkKind('mailto:user@qleex.com')).toBe('external')
  })

  it('tel:+79001234567 → external', () => {
    expect(getLinkKind('tel:+79001234567')).toBe('external')
  })
})

// ─── getAuthUrl ──────────────────────────────────────────────────────

describe('getAuthUrl', () => {
  it('no returnTo → /auth without query', () => {
    const url = getAuthUrl('master')
    expect(url).toContain('/auth')
    expect(url).not.toContain('returnTo')
  })

  it('valid returnTo → encoded in query', () => {
    const url = getAuthUrl('master', '/dashboard')
    expect(url).toContain('returnTo=%2Fdashboard')
  })

  it('client + allowlisted returnTo → present', () => {
    const url = getAuthUrl('client', '/masters/123')
    expect(url).toContain('returnTo=%2Fmasters%2F123')
  })

  it('client + denied returnTo → no param', () => {
    const url = getAuthUrl('client', '/admin/users')
    expect(url).toContain('/auth')
    expect(url).not.toContain('returnTo')
  })

  it('admin + valid returnTo', () => {
    const url = getAuthUrl('admin', '/dashboard')
    expect(url).toContain('/auth')
    expect(url).toContain('returnTo=%2Fdashboard')
  })
})

// ─── buildCrossDomainHref ────────────────────────────────────────────

describe('buildCrossDomainHref', () => {
  it('regular path → joinOrigin', () => {
    expect(buildCrossDomainHref('master', '/dashboard')).toBe(toMaster('/dashboard'))
  })

  it('/auth with returnTo → getAuthUrl', () => {
    const href = buildCrossDomainHref('master', '/auth', '/dashboard')
    expect(href).toContain('/auth')
    expect(href).toContain('returnTo')
  })

  it('client path → toClient', () => {
    expect(buildCrossDomainHref('client', '/masters')).toBe(toClient('/masters'))
  })
})

// ─── getOriginForContext ─────────────────────────────────────────────

describe('getOriginForContext', () => {
  it('client', () => {
    expect(getOriginForContext('client')).toBe(getClientOrigin())
  })

  it('master', () => {
    expect(getOriginForContext('master')).toBe(getMasterOrigin())
  })

  it('admin', () => {
    expect(getOriginForContext('admin')).toBe(getAdminOrigin())
  })
})

// ─── Host detection wrappers ─────────────────────────────────────────

describe('host detection wrappers', () => {
  it('getCurrentHostContext() does not throw', () => {
    expect(getCurrentHostContext()).toBeDefined()
  })

  it('isMasterHost() returns boolean', () => {
    expect(typeof isMasterHost()).toBe('boolean')
  })

  it('isSupportHost() returns false by default', () => {
    expect(isSupportHost()).toBe(false)
  })
})

// ─── Hostname getters ────────────────────────────────────────────────

describe('hostname getters — defaults', () => {
  it('getClientHost default', () => {
    expect(getClientHost()).toBe('localhost')
  })

  it('getMasterHost default', () => {
    expect(getMasterHost()).toBe('localhost')
  })

  it('getAdminHost default', () => {
    expect(getAdminHost()).toBe('localhost')
  })
})

// ─── toCtxPath ──────────────────────────────────────────────────────

describe('toCtxPath', () => {
  it('master + master → short path', () => {
    expect(toCtxPath('master', '/dashboard', 'master')).toBe('/dashboard')
  })

  it('master + dev → internal prefix', () => {
    expect(toCtxPath('master', '/dashboard', 'dev')).toBe('/master/dashboard')
  })

  it('master + client → internal prefix', () => {
    expect(toCtxPath('master', '/dashboard', 'client')).toBe('/master/dashboard')
  })

  it('admin + admin → short path', () => {
    expect(toCtxPath('admin', '/dashboard', 'admin')).toBe('/dashboard')
  })

  it('admin + dev → internal prefix', () => {
    expect(toCtxPath('admin', '/dashboard', 'dev')).toBe('/admin/dashboard')
  })

  it('client + dev → no prefix (client never prefixed)', () => {
    expect(toCtxPath('client', '/masters', 'dev')).toBe('/masters')
  })

  it('client + master → no prefix', () => {
    expect(toCtxPath('client', '/masters', 'master')).toBe('/masters')
  })

  it('support + dev → internal prefix', () => {
    expect(toCtxPath('support', '/tickets', 'dev')).toBe('/support/tickets')
  })
})

// ─── getPostLogoutHref ──────────────────────────────────────────────

describe('getPostLogoutHref', () => {
  it('dev → same-origin /auth', () => {
    expect(getPostLogoutHref('dev')).toEqual({ href: '/auth', isExternal: false })
  })

  it('client → same-origin /auth', () => {
    expect(getPostLogoutHref('client')).toEqual({ href: '/auth', isExternal: false })
  })

  it('master → same-origin /auth', () => {
    expect(getPostLogoutHref('master')).toEqual({ href: '/auth', isExternal: false })
  })

  it('admin → same-origin /auth', () => {
    expect(getPostLogoutHref('admin')).toEqual({ href: '/auth', isExternal: false })
  })

  it('reason=expired → query string', () => {
    expect(getPostLogoutHref('master', { reason: 'expired' })).toEqual({
      href: '/auth?reason=expired',
      isExternal: false,
    })
  })

  it('reason=manual → no query string', () => {
    expect(getPostLogoutHref('master', { reason: 'manual' })).toEqual({
      href: '/auth',
      isExternal: false,
    })
  })
})

// ─── isStagingHost ─────────────────────────────────────────────────

describe('isStagingHost', () => {
  it('matches bare staging.qleex.com', () => {
    expect(isStagingHost('staging.qleex.com')).toBe(true)
  })

  it('matches subdomains of staging.qleex.com', () => {
    expect(isStagingHost('master.staging.qleex.com')).toBe(true)
    expect(isStagingHost('admin.staging.qleex.com')).toBe(true)
    expect(isStagingHost('www.staging.qleex.com')).toBe(true)
  })

  it('matches with explicit port', () => {
    expect(isStagingHost('staging.qleex.com:3000')).toBe(true)
    expect(isStagingHost('master.staging.qleex.com:443')).toBe(true)
  })

  it('does NOT match prod apex or prod subdomains', () => {
    expect(isStagingHost('qleex.com')).toBe(false)
    expect(isStagingHost('master.qleex.com')).toBe(false)
    expect(isStagingHost('admin.qleex.com')).toBe(false)
    expect(isStagingHost('www.qleex.com')).toBe(false)
  })

  it('does NOT match lookalikes trying to spoof staging', () => {
    // staging.qleex.com.evil.tld — ensure regex is anchored at end
    expect(isStagingHost('staging.qleex.com.evil.tld')).toBe(false)
    // fake-staging.qleex.com — ensure the literal "staging" segment is bounded
    expect(isStagingHost('fake-staging.qleex.com')).toBe(false)
  })

  it('does NOT match localhost or dev', () => {
    expect(isStagingHost('localhost')).toBe(false)
    expect(isStagingHost('localhost:3000')).toBe(false)
    expect(isStagingHost('127.0.0.1')).toBe(false)
  })

  it('returns false for null/undefined/empty host', () => {
    expect(isStagingHost(null)).toBe(false)
    expect(isStagingHost(undefined)).toBe(false)
    expect(isStagingHost('')).toBe(false)
  })

  it('NEXT_PUBLIC_STAGING=true wins regardless of host', () => {
    vi.stubEnv('NEXT_PUBLIC_STAGING', 'true')
    expect(isStagingHost('qleex.com')).toBe(true)
    expect(isStagingHost('localhost')).toBe(true)
    expect(isStagingHost(null)).toBe(true)
  })

  it('NEXT_PUBLIC_STAGING=false does not force-enable on prod hosts', () => {
    vi.stubEnv('NEXT_PUBLIC_STAGING', 'false')
    expect(isStagingHost('qleex.com')).toBe(false)
    expect(isStagingHost('staging.qleex.com')).toBe(true) // host pattern still matches
  })
})

// ─── DEV_INTERNAL_PREFIXES ─────────────────────────────────────────

describe('DEV_INTERNAL_PREFIXES', () => {
  it('contains /master, /admin, /support', () => {
    expect(DEV_INTERNAL_PREFIXES).toContain('/master')
    expect(DEV_INTERNAL_PREFIXES).toContain('/admin')
    expect(DEV_INTERNAL_PREFIXES).toContain('/support')
  })
})

// ─── buildLocalAuthUrl (2026-05-23 ctx-aware collapse) ────────────────

import { buildLocalAuthUrl } from '../urls'

describe('buildLocalAuthUrl — ctx-aware returnTo collapse', () => {
  describe('legacy (no ctx) — back-compat for non-layout callers', () => {
    it('undefined returnTo → /auth', () => {
      expect(buildLocalAuthUrl()).toBe('/auth')
    })
    it('"/" returnTo → /auth (universal collapse — round-trips otherwise)', () => {
      expect(buildLocalAuthUrl('/')).toBe('/auth')
    })
    it('"/users" returnTo → /auth?returnTo=%2Fusers', () => {
      expect(buildLocalAuthUrl('/users')).toBe('/auth?returnTo=%2Fusers')
    })
  })

  describe('staff ctx — / collapses + default collapses', () => {
    it('admin "/" → /auth', () => {
      expect(buildLocalAuthUrl('/', 'admin')).toBe('/auth')
    })
    it('admin "/dashboard" → /auth (default-collision)', () => {
      expect(buildLocalAuthUrl('/dashboard', 'admin')).toBe('/auth')
    })
    it('master "/" → /auth', () => {
      expect(buildLocalAuthUrl('/', 'master')).toBe('/auth')
    })
    it('master "/dashboard" → /auth (default-collision)', () => {
      expect(buildLocalAuthUrl('/dashboard', 'master')).toBe('/auth')
    })
    it('support "/" → /auth', () => {
      expect(buildLocalAuthUrl('/', 'support')).toBe('/auth')
    })
    it('support "/dashboard" → /auth (default-collision)', () => {
      expect(buildLocalAuthUrl('/dashboard', 'support')).toBe('/auth')
    })
    it('admin "/users" → preserves returnTo', () => {
      expect(buildLocalAuthUrl('/users', 'admin')).toBe('/auth?returnTo=%2Fusers')
    })
    it('master "/calendar" → preserves returnTo', () => {
      expect(buildLocalAuthUrl('/calendar', 'master')).toBe('/auth?returnTo=%2Fcalendar')
    })
  })

  describe('client ctx — / collapses (universal), /masters collapses (default)', () => {
    it('client "/" → /auth (universal collapse)', () => {
      expect(buildLocalAuthUrl('/', 'client')).toBe('/auth')
    })
    it('client "/masters" → /auth (default-collision)', () => {
      expect(buildLocalAuthUrl('/masters', 'client')).toBe('/auth')
    })
    it('client "/profile" → preserves returnTo', () => {
      expect(buildLocalAuthUrl('/profile', 'client')).toBe('/auth?returnTo=%2Fprofile')
    })
  })

  describe('property: non-default paths roundtrip preserved', () => {
    it('arbitrary URL-safe paths preserve via encodeURIComponent', () => {
      const cases = ['/x', '/abc', '/path/with/slashes', '/path?q=1', '/path#frag']
      for (const p of cases) {
        if (p === '/' || p === '/dashboard' || p === '/masters') continue
        const out = buildLocalAuthUrl(p, 'admin')
        const m = out.match(/returnTo=([^&]+)/)
        expect(m).not.toBeNull()
        expect(decodeURIComponent(m![1]!)).toBe(p)
      }
    })
  })
})
