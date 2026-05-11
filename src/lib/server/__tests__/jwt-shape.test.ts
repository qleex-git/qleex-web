import { describe, it, expect } from 'vitest'
import { extractBearerToken, validateJwtShape } from '../jwt-shape'

function base64UrlEncode(s: string): string {
  return Buffer.from(s, 'utf-8').toString('base64')
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
}

function buildJwt(payload: Record<string, unknown>): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = base64UrlEncode(JSON.stringify(payload))
  return `${header}.${body}.sig-not-verified-here`
}

describe('validateJwtShape', () => {
  const now = Math.floor(Date.now() / 1000)

  it('accepts a well-formed JWT with exp in the future and non-blank sub', () => {
    const result = validateJwtShape(buildJwt({ sub: 'u-123', exp: now + 3600 }))
    expect(result.ok).toBe(true)
  })

  it('rejects non-3-segment input', () => {
    expect(validateJwtShape('abc')).toMatchObject({ ok: false, reason: 'malformed_format' })
    expect(validateJwtShape('abc.def')).toMatchObject({ ok: false, reason: 'malformed_format' })
    expect(validateJwtShape('a.b.c.d')).toMatchObject({ ok: false, reason: 'malformed_format' })
  })

  it('rejects non-base64url payload', () => {
    // Header valid, payload contains invalid base64url chars after padding.
    // atob throws on illegal base64 — surfaced as malformed_base64.
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256' }))
    expect(validateJwtShape(`${header}.!!not!!base64!!.sig`))
      .toMatchObject({ ok: false, reason: 'malformed_base64' })
  })

  it('rejects payload that decodes to non-JSON', () => {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256' }))
    const garbage = base64UrlEncode('not-json-at-all')
    expect(validateJwtShape(`${header}.${garbage}.sig`))
      .toMatchObject({ ok: false, reason: 'malformed_payload_json' })
  })

  it('rejects payload that decodes to a JSON array (not an object)', () => {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256' }))
    const arr = base64UrlEncode(JSON.stringify(['not', 'an', 'object']))
    expect(validateJwtShape(`${header}.${arr}.sig`))
      .toMatchObject({ ok: false, reason: 'payload_not_object' })
  })

  it('rejects payload missing exp claim', () => {
    expect(validateJwtShape(buildJwt({ sub: 'u-123' })))
      .toMatchObject({ ok: false, reason: 'missing_or_invalid_exp' })
  })

  it('rejects payload with non-numeric exp', () => {
    expect(validateJwtShape(buildJwt({ sub: 'u-123', exp: 'soon' })))
      .toMatchObject({ ok: false, reason: 'missing_or_invalid_exp' })
  })

  it('rejects expired payload (exp + 30s leeway < now)', () => {
    expect(validateJwtShape(buildJwt({ sub: 'u-123', exp: now - 7200 })))
      .toMatchObject({ ok: false, reason: 'expired' })
  })

  it('accepts payload still within 30s leeway after exp', () => {
    // exp is 10 seconds in the past — leeway covers it.
    expect(validateJwtShape(buildJwt({ sub: 'u-123', exp: now - 10 })))
      .toEqual({ ok: true })
  })

  it('rejects payload with missing or blank sub', () => {
    expect(validateJwtShape(buildJwt({ exp: now + 3600 })))
      .toMatchObject({ ok: false, reason: 'missing_or_invalid_sub' })
    expect(validateJwtShape(buildJwt({ exp: now + 3600, sub: '' })))
      .toMatchObject({ ok: false, reason: 'missing_or_invalid_sub' })
    expect(validateJwtShape(buildJwt({ exp: now + 3600, sub: '   ' })))
      .toMatchObject({ ok: false, reason: 'missing_or_invalid_sub' })
  })

  it('decodes cyrillic characters in payload claims without corruption', () => {
    // Name claim with cyrillic; the helper roundtrips UTF-8 through TextDecoder.
    // The "ok" path doesn't read non-required claims, but the absence of a
    // throw is the test — base64url + JSON.parse must survive multibyte input.
    expect(validateJwtShape(buildJwt({ sub: 'Иван Петров', exp: now + 3600 })))
      .toEqual({ ok: true })
  })
})

describe('extractBearerToken', () => {
  it('returns token from a well-formed Bearer header', () => {
    expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi')
  })

  it('trims trailing whitespace from extracted token', () => {
    expect(extractBearerToken('Bearer abc.def.ghi  ')).toBe('abc.def.ghi')
  })

  it('returns null for null / undefined / empty input', () => {
    expect(extractBearerToken(null)).toBeNull()
    expect(extractBearerToken(undefined)).toBeNull()
    expect(extractBearerToken('')).toBeNull()
  })

  it('returns null when scheme is not Bearer', () => {
    expect(extractBearerToken('Basic dXNlcjpwYXNz')).toBeNull()
    expect(extractBearerToken('Token abc')).toBeNull()
  })

  it('returns null when there is no token after Bearer', () => {
    expect(extractBearerToken('Bearer')).toBeNull()
    expect(extractBearerToken('Bearer ')).toBeNull()
  })
})
