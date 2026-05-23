import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { NextRequest } from 'next/server'
import { getRequestHost } from '../getRequestHost'

function makeReq(headers: Record<string, string>): NextRequest {
  return {
    headers: {
      get: (k: string) => headers[k.toLowerCase()] ?? null,
    },
  } as unknown as NextRequest
}

describe('getRequestHost', () => {
  beforeEach(() => { vi.unstubAllEnvs() })

  it('returns Host header by default (TRUST_FORWARDED_HOST unset)', () => {
    const req = makeReq({ host: 'qleex.com', 'x-forwarded-host': 'attacker.com' })
    expect(getRequestHost(req)).toBe('qleex.com')
  })

  it('returns Host header when TRUST_FORWARDED_HOST=false', () => {
    vi.stubEnv('TRUST_FORWARDED_HOST', 'false')
    const req = makeReq({ host: 'qleex.com', 'x-forwarded-host': 'attacker.com' })
    expect(getRequestHost(req)).toBe('qleex.com')
  })

  it('honors single-value XFH when TRUST_FORWARDED_HOST=true', () => {
    vi.stubEnv('TRUST_FORWARDED_HOST', 'true')
    const req = makeReq({ host: 'internal-lb.local', 'x-forwarded-host': 'qleex.com' })
    expect(getRequestHost(req)).toBe('qleex.com')
  })

  it('REFUSES to interpret multi-hop XFH (safety: falls back to Host)', () => {
    // Per RFC 7239, multi-value XFH is ambiguous without a trusted-proxy
    // CIDR config — leftmost is the client-supplied (attacker-controlled)
    // value. Refusing avoids the spoofing class entirely.
    vi.stubEnv('TRUST_FORWARDED_HOST', 'true')
    const req = makeReq({
      host: 'internal-lb.local',
      'x-forwarded-host': 'admin.qleex.com,internal-lb.local',
    })
    expect(getRequestHost(req)).toBe('internal-lb.local')
  })

  it('falls back to empty string if Host header missing', () => {
    const req = makeReq({})
    expect(getRequestHost(req)).toBe('')
  })

  it('trims whitespace from single-value XFH', () => {
    vi.stubEnv('TRUST_FORWARDED_HOST', 'true')
    const req = makeReq({ host: 'foo', 'x-forwarded-host': '  qleex.com  ' })
    expect(getRequestHost(req)).toBe('qleex.com')
  })

  it('falls back to Host on empty XFH (preserves Host header)', () => {
    vi.stubEnv('TRUST_FORWARDED_HOST', 'true')
    const req = makeReq({ host: 'qleex.com', 'x-forwarded-host': '' })
    expect(getRequestHost(req)).toBe('qleex.com')
  })
})
