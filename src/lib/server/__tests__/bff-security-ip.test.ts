import { afterEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'
import { resolveClientIp } from '../bff-security'

function makeReq(headers: Record<string, string>): NextRequest {
  return {
    headers: {
      get: (k: string) => headers[k.toLowerCase()] ?? null,
    },
  } as unknown as NextRequest
}

// A Cloudflare-owned upstream IP (within 104.16.0.0/13) so the CF path validates.
const CF_UPSTREAM = '104.16.0.1'

describe('resolveClientIp', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('prefers cf-connecting-ip when present', () => {
    const req = makeReq({
      'cf-connecting-ip': '9.9.9.9',
      'x-real-ip': '8.8.8.8',
      'x-forwarded-for': '1.1.1.1, 2.2.2.2',
    })
    expect(resolveClientIp(req)).toBe('9.9.9.9')
  })

  it('falls back to x-real-ip when no cf header', () => {
    const req = makeReq({
      'x-real-ip': '8.8.8.8',
      'x-forwarded-for': '1.1.1.1, 2.2.2.2',
    })
    expect(resolveClientIp(req)).toBe('8.8.8.8')
  })

  it('falls back to leftmost x-forwarded-for entry', () => {
    const req = makeReq({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' })
    expect(resolveClientIp(req)).toBe('1.1.1.1')
  })

  it('returns "unknown" when no proxy headers', () => {
    expect(resolveClientIp(makeReq({}))).toBe('unknown')
  })

  it('trims whitespace in headers', () => {
    const req = makeReq({ 'x-forwarded-for': '  1.1.1.1  , 2.2.2.2' })
    expect(resolveClientIp(req)).toBe('1.1.1.1')
  })

  describe('production XFF hardening', () => {
    it('returns cf-connecting-ip when the upstream is a Cloudflare IP (prod)', () => {
      vi.stubEnv('NODE_ENV', 'production')
      const req = makeReq({
        'cf-connecting-ip': '9.9.9.9',
        'x-real-ip': CF_UPSTREAM,
      })
      expect(resolveClientIp(req)).toBe('9.9.9.9')
    })

    it('returns x-real-ip when present (prod)', () => {
      vi.stubEnv('NODE_ENV', 'production')
      const req = makeReq({
        'x-real-ip': '8.8.8.8',
        'x-forwarded-for': '1.1.1.1, 2.2.2.2',
      })
      expect(resolveClientIp(req)).toBe('8.8.8.8')
    })

    it('does NOT trust raw XFF in prod — buckets to "unknown"', () => {
      vi.stubEnv('NODE_ENV', 'production')
      const req = makeReq({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' })
      expect(resolveClientIp(req)).toBe('unknown')
    })

    it('keeps the XFF fallback in dev/test (per-IP value)', () => {
      vi.stubEnv('NODE_ENV', 'development')
      const req = makeReq({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' })
      expect(resolveClientIp(req)).toBe('1.1.1.1')
    })

    it('returns x-real-ip in prod even with a spoofed XFF also present', () => {
      vi.stubEnv('NODE_ENV', 'production')
      const req = makeReq({
        'x-real-ip': '8.8.8.8',
        'x-forwarded-for': '6.6.6.6',
      })
      expect(resolveClientIp(req)).toBe('8.8.8.8')
    })

    it('returns "unknown" in prod when nothing is present', () => {
      vi.stubEnv('NODE_ENV', 'production')
      expect(resolveClientIp(makeReq({}))).toBe('unknown')
    })

    it('does NOT validate a cf-connecting-ip claim via a spoofable XFF (CF-spoof)', () => {
      // Attacker reaching the app directly (no x-real-ip): sends a victim IP in
      // cf-connecting-ip + a real CF-CIDR IP in X-Forwarded-For. The old code
      // validated the CF claim against XFF and returned the victim IP; now, with
      // no trusted x-real-ip, the CF claim is unverifiable → bucket to 'unknown'.
      vi.stubEnv('NODE_ENV', 'production')
      const req = makeReq({
        'cf-connecting-ip': '9.9.9.9', // claimed victim
        'x-forwarded-for': CF_UPSTREAM, // attacker-supplied CF-CIDR IP
      })
      expect(resolveClientIp(req)).toBe('unknown')
    })
  })
})
