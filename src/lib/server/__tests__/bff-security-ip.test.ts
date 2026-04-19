import { describe, expect, it } from 'vitest'
import type { NextRequest } from 'next/server'
import { resolveClientIp } from '../bff-security'

function makeReq(headers: Record<string, string>): NextRequest {
  return {
    headers: {
      get: (k: string) => headers[k.toLowerCase()] ?? null,
    },
  } as unknown as NextRequest
}

describe('resolveClientIp', () => {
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
})
